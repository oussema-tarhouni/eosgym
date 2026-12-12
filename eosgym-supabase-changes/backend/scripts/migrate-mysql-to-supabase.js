#!/usr/bin/env node
/**
 * One-off data copy: old MySQL database -> Supabase Postgres.
 *
 *   1. Apply supabase/migrations/*.sql to the new database (schema only — do NOT run seed.sql).
 *   2. MYSQL_URL=mysql://user:pass@host:3306/eos DATABASE_URL=postgresql://... node scripts/migrate-mysql-to-supabase.js
 *
 * Keeps all primary keys, so foreign keys, JWT user ids and the apps keep working.
 * DATETIME/TIMESTAMP values are read as Tunis time (+01:00), like the old pool did, and stored as timestamptz.
 * Refuses to run if the target already has users/exercises (pass --force to append anyway).
 * Needs `npm i -D mysql2` (it is a dev-only dependency now).
 */
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../eos_env.env") });
const mysql = require("mysql2/promise");
const { Pool } = require("pg");

// parents before children
const TABLES = [
  "users", "membership_plans", "class_categories", "trainers", "products", "exercises", "programs", "foods", "announcements", "posters",
  "memberships", "classes", "bookings", "workouts", "diet_logs", "orders", "order_items", "notifications",
  "user_plans", "user_diet", "weight_logs", "meal_checks", "tokens", "refresh_tokens", "revoked_access_tokens",
];
const NO_ID = new Set(["user_plans", "user_diet", "weight_logs", "meal_checks"]);
const STRING_ID = new Set(["exercises", "programs", "foods"]);

(async () => {
  if (!process.env.MYSQL_URL || !process.env.DATABASE_URL) throw new Error("Set MYSQL_URL and DATABASE_URL");
  const my = await mysql.createConnection({ uri: process.env.MYSQL_URL, timezone: "+01:00", dateStrings: ["DATE"] });
  const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
  const pg = new Pool({ connectionString: process.env.DATABASE_URL, ssl: local ? false : { rejectUnauthorized: false } });
  const client = await pg.connect();

  const nonEmpty = (await client.query("select (select count(*) from users) + (select count(*) from exercises) as n")).rows[0].n;
  if (Number(nonEmpty) > 0 && !process.argv.includes("--force")) throw new Error("Target is not empty (users/exercises). Start from a fresh schema or pass --force.");

  try {
    await client.query("BEGIN");
    for (const t of TABLES) {
      let rows;
      try { [rows] = await my.query(`SELECT * FROM \`${t}\``); }
      catch (e) { if (e.code === "ER_NO_SUCH_TABLE") { console.log(`skip   ${t} (not in MySQL)`); continue; } throw e; }
      if (!rows.length) { console.log(`copied ${t}: 0`); continue; }

      const meta = (await client.query("select column_name, data_type from information_schema.columns where table_schema='public' and table_name=$1", [t])).rows;
      const types = Object.fromEntries(meta.map((m) => [m.column_name, m.data_type]));
      const cols = Object.keys(rows[0]).filter((c) => types[c]);          // drops columns that no longer exist (e.g. phone_verified_at)
      const conv = (c, v) => (v === null || v === undefined ? null : types[c] === "boolean" ? !!v : v);

      for (const r of rows) {
        await client.query(
          `insert into public.${t} (${cols.join(",")}) ${cols.some((c) => c === "id") && !STRING_ID.has(t) ? "overriding system value" : ""} values (${cols.map((_, i) => `$${i + 1}`).join(",")})`,
          cols.map((c) => conv(c, r[c]))
        );
      }
      console.log(`copied ${t}: ${rows.length}`);
    }
    // identity sequences must continue after the highest imported id
    for (const t of TABLES.filter((x) => !NO_ID.has(x) && !STRING_ID.has(x))) {
      await client.query(`select setval(pg_get_serial_sequence('public.${t}', 'id'), greatest(coalesce((select max(id) from public.${t}), 0), 1), (select count(*) > 0 from public.${t}))`);
    }
    await client.query("COMMIT");
    console.log("Done. Verify row counts, then switch the backend to DATABASE_URL.");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release(); await pg.end(); await my.end();
  }
})().catch((e) => { console.error("FAILED (nothing was written):", e.message); process.exit(1); });
