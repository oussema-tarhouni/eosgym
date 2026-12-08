const pool = require("../config/database");
const N = require("../utils/nutrition");
const { buildPlan } = require("../utils/mealPlan");
const Diet = require("./dietModel");

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const bad = (m) => { const e = new Error(m); e.status = 400; return e; };
const today = () => new Date().toISOString().slice(0, 10);
const dayOf = (d) => { if (d == null || d === "") return today(); if (!DAY.test(d)) throw bad("Invalid day"); return d; };
const dayNum = (d) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
const targetsOf = (d) => (d && d.kcal ? { kcal: d.kcal, protein: d.protein, fat: d.fat, carbs: d.carbs } : null);

async function plan(userId, day, variant) {
  const diet = await Diet.getForUser(userId);
  const targets = targetsOf(diet);
  if (!targets) return { targets: null, meals: [], totals: null, eaten: {}, variant: 0 };
  const [foods] = await pool.query("SELECT * FROM foods WHERE is_active = 1");
  const v = Number.isInteger(variant) && variant >= 0 ? variant : dayNum(day) % 3;
  const built = buildPlan(targets, foods, v);
  const [checks] = await pool.query("SELECT meal FROM meal_checks WHERE user_id = ? AND day = ?", [userId, day]);
  return { targets, ...built, eaten: Object.fromEntries(checks.map((c) => [c.meal, true])), variant: v };
}

async function checkMeal(userId, { day, meal, eaten, variant }) {
  day = dayOf(day);
  if (!eaten) { await pool.execute("DELETE FROM meal_checks WHERE user_id = ? AND day = ? AND meal = ?", [userId, day, meal]); return { ok: true }; }
  const p = await plan(userId, day, variant === undefined ? undefined : Number(variant));
  const m = p.meals.find((x) => x.key === meal);
  if (!m) throw bad("Unknown meal");
  await pool.execute(
    `INSERT INTO meal_checks (user_id, day, meal, kcal, protein, carbs, fat) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE kcal = VALUES(kcal), protein = VALUES(protein), carbs = VALUES(carbs), fat = VALUES(fat)`,
    [userId, day, meal, m.kcal, m.protein, m.carbs, m.fat]
  );
  return { ok: true };
}

async function logWeight(userId, { day, weight_kg }) {
  day = dayOf(day);
  const w = Number(String(weight_kg).replace(",", "."));
  if (!Number.isFinite(w) || w < 30 || w > 300) throw bad("Invalid weight");
  await pool.execute("INSERT INTO weight_logs (user_id, day, weight_kg) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE weight_kg = VALUES(weight_kg)", [userId, day, w]);
  // the newest weight feeds the diet targets
  const [[last]] = await pool.query("SELECT DATE_FORMAT(MAX(day), '%Y-%m-%d') AS day FROM weight_logs WHERE user_id = ?", [userId]);
  if (last.day === day)
    await pool.execute("UPDATE users SET weight_kg = ? WHERE id = ?", [w, userId]);
  return { ok: true };
}

async function progress(userId, day) {
  day = dayOf(day);
  const diet = await Diet.getForUser(userId);
  const [eaten] = await pool.query(
    "SELECT DATE_FORMAT(day, '%Y-%m-%d') AS day, SUM(kcal) AS kcal, SUM(protein) AS protein, SUM(carbs) AS carbs, SUM(fat) AS fat FROM meal_checks WHERE user_id = ? AND day BETWEEN DATE_SUB(?, INTERVAL 6 DAY) AND ? GROUP BY day",
    [userId, day, day]
  );
  const byDay = Object.fromEntries(eaten.map((r) => [r.day, r]));
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(dayNum(day) * 86400000 - i * 86400000).toISOString().slice(0, 10);
    const r = byDay[d];
    week.push({ day: d, kcal: r ? Number(r.kcal) : 0, protein: r ? Number(r.protein) : 0 });
  }
  const [w] = await pool.query("SELECT DATE_FORMAT(day, '%Y-%m-%d') AS day, weight_kg FROM weight_logs WHERE user_id = ? ORDER BY day DESC LIMIT 30", [userId]);
  const weights = w.reverse().map((r) => ({ day: r.day, weight: Number(r.weight_kg) }));
  const t = byDay[day];
  return {
    targets: targetsOf(diet), goal: diet?.goal,
    today: { kcal: t ? Number(t.kcal) : 0, protein: t ? Number(t.protein) : 0, carbs: t ? Number(t.carbs) : 0, fat: t ? Number(t.fat) : 0 },
    week, weights, start_weight: diet?.weight_kg ?? null,
  };
}

module.exports = { plan, checkMeal, logWeight, progress };
