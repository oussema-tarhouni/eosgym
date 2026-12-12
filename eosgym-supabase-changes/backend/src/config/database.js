// Supabase Postgres connection (replaces the old mysql2 pool).
// DATABASE_URL = Supabase dashboard → Project Settings → Database → Connection string
// (use the "Transaction pooler" string, port 6543, for a server that can scale; "Session pooler"/direct also work).
const { Pool, types } = require("pg");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../../eos_env.env") });

// pg returns int8 (COUNT/SUM) as strings and DATE as JS Date; mysql2 gave numbers / plain values.
types.setTypeParser(20, (v) => parseInt(v, 10)); // int8 -> number
types.setTypeParser(1082, (v) => v);             // date -> 'YYYY-MM-DD' (no timezone shifting)

const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || "");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: parseInt(process.env.DB_POOL_MAX, 10) || 10,
  ssl: process.env.DATABASE_SSL === "false" || local ? false : { rejectUnauthorized: false },
});
pool.on("error", (err) => console.error("Postgres pool error:", err.message));

const query = (text, params) => pool.query(text, params);
const rows = async (text, params) => (await pool.query(text, params)).rows;
const one = async (text, params) => (await pool.query(text, params)).rows[0] || null;

// Run fn(client) inside a transaction; commits on success, rolls back on any throw.
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch {}
    throw err;
  } finally {
    client.release();
  }
}

// { name: "x", age: 3 } -> { sql: "name = $1, age = $2", values: ["x", 3] }. Keys must come from a code-side whitelist.
function setClause(obj, offset = 0) {
  const keys = Object.keys(obj);
  return { sql: keys.map((k, i) => `${k} = $${offset + i + 1}`).join(", "), values: keys.map((k) => obj[k]) };
}

module.exports = { pool, query, rows, one, tx, setClause };
