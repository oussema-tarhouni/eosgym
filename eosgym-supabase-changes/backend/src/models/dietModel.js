const db = require("../config/database");
const N = require("../utils/nutrition");

const USER_COLS = "u.id, u.name, u.email, u.gender, u.age, u.height_cm, u.weight_kg, u.goals, u.days_per_week, d.goal AS d_goal, d.activity AS d_activity";

function shape(r) {
  const goal = r.d_goal || N.defaultGoal(r.goals);
  const activity = r.d_activity != null ? Number(r.d_activity) : N.defaultActivity(r.days_per_week);
  const data = { gender: r.gender || "male", age: r.age, height_cm: r.height_cm, weight_kg: r.weight_kg != null ? Number(r.weight_kg) : null };
  return { id: r.id, name: r.name, email: r.email, ...data, registered_goals: r.goals, goal, activity, ...(N.calculate({ ...data, goal, activity }) || { kcal: null, protein: null, fat: null, carbs: null }) };
}

async function getForUser(userId) {
  const r = await db.one(`SELECT ${USER_COLS} FROM users u LEFT JOIN user_diet d ON d.user_id = u.id WHERE u.id = $1`, [userId]);
  return r ? shape(r) : null;
}

async function listAll() {
  const rows = await db.rows(`SELECT ${USER_COLS} FROM users u LEFT JOIN user_diet d ON d.user_id = u.id WHERE u.role <> 'admin' ORDER BY u.name`);
  return rows.map(shape);
}

const bad = (m) => { const e = new Error(m); e.status = 400; return e; };

// Partial update: body data goes to users, goal/activity to user_diet.
async function save(userId, b) {
  const cur = await getForUser(userId);
  if (!cur) throw bad("User not found");
  const u = {};
  if (b.gender !== undefined && b.gender !== "") { if (!["male", "female"].includes(b.gender)) throw bad("Invalid sex"); u.gender = b.gender; }
  const num = (k, lo, hi, label) => {
    if (b[k] === undefined || b[k] === "" || b[k] === null) return;
    const v = Number(b[k]);
    if (!Number.isFinite(v) || v < lo || v > hi) throw bad(`Invalid ${label}`);
    u[k] = v;
  };
  num("age", 10, 100, "age"); num("height_cm", 100, 250, "height"); num("weight_kg", 30, 300, "weight");
  if (Object.keys(u).length) {
    const { sql, values } = db.setClause(u);
    await db.query(`UPDATE users SET ${sql} WHERE id = $${values.length + 1}`, [...values, userId]);
  }

  const goal = b.goal !== undefined && b.goal !== "" ? b.goal : cur.goal;
  const activity = b.activity !== undefined && b.activity !== "" ? Number(b.activity) : cur.activity;
  if (!N.GOALS.includes(goal)) throw bad("Invalid goal");
  if (!N.ACTIVITY.includes(activity)) throw bad("Invalid activity level");
  await db.query(
    "INSERT INTO user_diet (user_id, goal, activity) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET goal = EXCLUDED.goal, activity = EXCLUDED.activity",
    [userId, goal, activity]
  );
  return getForUser(userId);
}

async function reset(userId) { await db.query("DELETE FROM user_diet WHERE user_id = $1", [userId]); }

module.exports = { getForUser, listAll, save, reset };
