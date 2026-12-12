const db = require("../config/database");

const PROFILE_FIELDS = ["gender", "age", "height_cm", "weight_kg", "goals", "experience", "days_per_week"];
const PUBLIC_COLS = "id, name, email, phone, gender, age, height_cm, weight_kg, goals, experience, days_per_week, avatar, password_hash, role, level, status, preferred_category, created_at, email_verified_at";

async function createUser({ name, email, phone, passwordHash, avatar, profile = {} }) {
  const data = { name, email, phone, password_hash: passwordHash, avatar: avatar || null };
  for (const k of PROFILE_FIELDS) if (profile[k] !== undefined) data[k] = profile[k];
  const cols = Object.keys(data);
  const r = await db.one(
    `INSERT INTO users (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
    cols.map((c) => data[c])
  );
  return r.id;
}

const findByEmail = (email) => db.one("SELECT * FROM users WHERE email = $1", [email]);
const findByPhone = (phone) => db.one("SELECT * FROM users WHERE phone = $1", [phone]);
const findById = (id) => db.one(`SELECT ${PUBLIC_COLS} FROM users WHERE id = $1`, [id]);

async function updateProfile(id, { name, email, avatar, ...rest }) {
  const f = {};
  if (name !== undefined) f.name = name;
  if (email !== undefined) { f.email = email; f.email_verified_at = null; }
  if (avatar !== undefined) f.avatar = avatar;
  for (const k of PROFILE_FIELDS) if (rest[k] !== undefined) f[k] = rest[k];
  if (!Object.keys(f).length) return;
  const { sql, values } = db.setClause(f);
  await db.query(`UPDATE users SET ${sql} WHERE id = $${values.length + 1}`, [...values, id]);
}

const updatePassword = (id, passwordHash) => db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, id]);
const setEmailVerified = (id) => db.query("UPDATE users SET email_verified_at = now() WHERE id = $1", [id]);

module.exports = { createUser, findByEmail, findByPhone, findById, updateProfile, updatePassword, setEmailVerified, PROFILE_FIELDS };
