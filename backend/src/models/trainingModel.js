const pool = require("../config/database");

const j = (v, d) => { if (v == null) return d; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return d; } };

async function listExercises() {
  const [rows] = await pool.query("SELECT * FROM exercises WHERE is_active = 1 ORDER BY grp, part, name");
  return rows.map((r) => ({
    id: r.id, name: r.name, group: r.grp, part: r.part, equipment: r.equipment, level: r.level,
    how: r.how_to || "", image: r.image_url || undefined, video: r.video_url || undefined,
  }));
}

async function listPrograms() {
  const [rows] = await pool.query("SELECT * FROM programs WHERE is_active = 1 ORDER BY FIELD(level,'Beginner','Intermediate','Advanced','Ultimate'), title");
  return rows.map((r) => ({
    id: r.id, title: r.title, level: r.level, weeks: r.weeks, icon: r.icon, tag: r.tag || undefined,
    description: r.description || "", days: j(r.days, []),
  }));
}

async function getPlan(userId) {
  const [[r]] = await pool.query("SELECT * FROM user_plans WHERE user_id = ?", [userId]);
  if (!r) return null;
  return {
    programId: r.program_id, start: r.start_date, reminder: j(r.reminder, { h: 18, m: 0 }),
    checkins: j(r.checkins, {}), ticks: j(r.ticks, {}), notified: j(r.notified, []),
  };
}

async function savePlan(userId, p) {
  const [[prog]] = await pool.query("SELECT id FROM programs WHERE id = ?", [p.programId]);
  if (!prog) throw new Error("Unknown program");
  await pool.execute(
    `INSERT INTO user_plans (user_id, program_id, start_date, reminder, checkins, ticks, notified)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE program_id = VALUES(program_id), start_date = VALUES(start_date), reminder = VALUES(reminder),
       checkins = VALUES(checkins), ticks = VALUES(ticks), notified = VALUES(notified)`,
    [userId, p.programId, p.start, JSON.stringify(p.reminder || { h: 18, m: 0 }), JSON.stringify(p.checkins || {}),
      JSON.stringify(p.ticks || {}), JSON.stringify(p.notified || [])]
  );
}

async function deletePlan(userId) {
  await pool.execute("DELETE FROM user_plans WHERE user_id = ?", [userId]);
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
    if (c === "is_active") v = v === true || v === 1 || v === "1" || v === "true" ? 1 : 0;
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

async function adminList(table) {
  const [rows] = await pool.query(`SELECT * FROM ${table} ORDER BY ${TABLES[table].order}`);
  return rows;
}

async function adminCreate(table, data) {
  const d = clean(table, data);
  const base = slug(data.name || data.title);
  let id = base;
  for (let i = 2; ; i++) {
    const [[hit]] = await pool.query(`SELECT id FROM ${table} WHERE id = ?`, [id]);
    if (!hit) break;
    id = `${base}-${i}`;
  }
  const keys = Object.keys(d);
  await pool.execute(`INSERT INTO ${table} (id, ${keys.join(", ")}) VALUES (?${", ?".repeat(keys.length)})`, [id, ...keys.map((k) => d[k])]);
  return id;
}

async function adminUpdate(table, id, data) {
  const d = clean(table, data);
  const keys = Object.keys(d);
  if (!keys.length) return;
  await pool.execute(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`, [...keys.map((k) => d[k]), id]);
}

async function adminDelete(table, id) {
  const [r] = await pool.execute(`DELETE FROM ${table} WHERE id = ?`, [id]);
  return r.affectedRows > 0;
}

module.exports = { adminList, adminCreate, adminUpdate, adminDelete, listExercises, listPrograms, getPlan, savePlan, deletePlan };
