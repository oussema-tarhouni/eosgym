const db = require("../config/database");

const j = (v, d) => { if (v == null) return d; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return d; } };

async function listExercises() {
  const rows = await db.rows("SELECT * FROM exercises WHERE is_active = true ORDER BY grp, part, name");
  return rows.map((r) => ({
    id: r.id, name: r.name, group: r.grp, part: r.part, equipment: r.equipment, level: r.level,
    how: r.how_to || "", image: r.image_url || undefined, video: r.video_url || undefined,
  }));
}

async function listPrograms() {
  const rows = await db.rows("SELECT * FROM programs WHERE is_active = true ORDER BY CASE level WHEN 'Beginner' THEN 1 WHEN 'Intermediate' THEN 2 WHEN 'Advanced' THEN 3 WHEN 'Ultimate' THEN 4 ELSE 5 END, title");
  return rows.map((r) => ({
    id: r.id, title: r.title, level: r.level, weeks: r.weeks, icon: r.icon, tag: r.tag || undefined,
    description: r.description || "", days: j(r.days, []),
  }));
}

async function getPlan(userId) {
  const r = await db.one("SELECT * FROM user_plans WHERE user_id = $1", [userId]);
  if (!r) return null;
  return {
    programId: r.program_id, start: r.start_date, reminder: j(r.reminder, { h: 18, m: 0 }),
    checkins: j(r.checkins, {}), ticks: j(r.ticks, {}), notified: j(r.notified, []),
  };
}

async function savePlan(userId, p) {
  const prog = await db.one("SELECT id FROM programs WHERE id = $1", [p.programId]);
  if (!prog) throw new Error("Unknown program");
  await db.query(
    `INSERT INTO user_plans (user_id, program_id, start_date, reminder, checkins, ticks, notified)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET program_id = EXCLUDED.program_id, start_date = EXCLUDED.start_date, reminder = EXCLUDED.reminder,
       checkins = EXCLUDED.checkins, ticks = EXCLUDED.ticks, notified = EXCLUDED.notified`,
    [userId, p.programId, p.start, JSON.stringify(p.reminder || { h: 18, m: 0 }), JSON.stringify(p.checkins || {}),
      JSON.stringify(p.ticks || {}), JSON.stringify(p.notified || [])]
  );
}

async function deletePlan(userId) {
  await db.query("DELETE FROM user_plans WHERE user_id = $1", [userId]);
}

// ───── Admin CRUD (string ids, whitelisted columns) ─────
const TABLES = {
  exercises: { cols: ["name", "grp", "part", "equipment", "level", "how_to", "image_url", "video_url", "is_active"], order: "grp, part, name" },
  foods: { cols: ["name", "category", "kcal", "protein", "carbs", "fat", "unit_name", "unit_g", "is_active"], order: "category, name" },
  programs: { cols: ["title", "level", "weeks", "icon", "tag", "description", "days", "is_active"], order: "title" },
};
const slug = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "item";

function clean(table, data) {
  const out = {};
  for (const c of TABLES[table].cols) {
    if (data[c] === undefined) continue;
    let v = data[c];
    if (c === "is_active") v = v === true || v === 1 || v === "1" || v === "true";
    else if (["weeks", "kcal", "protein", "carbs", "fat", "unit_g"].includes(c)) v = v === "" || v === null ? null : Number(v);
    else if (c === "days") {
      const arr = typeof v === "string" ? JSON.parse(v) : v;
      if (!Array.isArray(arr) || !arr.every((d) => Array.isArray(d.slots))) throw new Error("days must be a JSON list of {wd,title,focus,slots}");
      v = JSON.stringify(arr);
    } else if (v === "") v = null;
    out[c] = v;
  }
  return out;
}

const tbl = (t) => { if (!TABLES[t]) throw Object.assign(new Error("Unknown table"), { status: 400 }); return t; };

async function adminList(table) {
  return db.rows(`SELECT * FROM ${tbl(table)} ORDER BY ${TABLES[table].order}`);
}

async function adminCreate(table, data) {
  tbl(table);
  const d = clean(table, data);
  const base = slug(data.name || data.title);
  let id = base;
  for (let i = 2; ; i++) {
    if (!(await db.one(`SELECT id FROM ${table} WHERE id = $1`, [id]))) break;
    id = `${base}-${i}`;
  }
  const keys = Object.keys(d);
  await db.query(`INSERT INTO ${table} (id, ${keys.join(", ")}) VALUES ($1${keys.map((_, i) => `, $${i + 2}`).join("")})`, [id, ...keys.map((k) => d[k])]);
  return id;
}

async function adminUpdate(table, id, data) {
  tbl(table);
  const d = clean(table, data);
  if (!Object.keys(d).length) return;
  const { sql, values } = db.setClause(d);
  await db.query(`UPDATE ${table} SET ${sql} WHERE id = $${values.length + 1}`, [...values, id]);
}

async function adminDelete(table, id) {
  return (await db.query(`DELETE FROM ${tbl(table)} WHERE id = $1`, [id])).rowCount > 0;
}

module.exports = { adminList, adminCreate, adminUpdate, adminDelete, listExercises, listPrograms, getPlan, savePlan, deletePlan };
