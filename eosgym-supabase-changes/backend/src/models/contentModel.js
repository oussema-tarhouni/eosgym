const db = require("../config/database");

// Shared helpers: update only the provided (non-undefined) whitelisted fields.
async function patch(table, id, map) {
  const f = Object.fromEntries(Object.entries(map).filter(([, v]) => v !== undefined));
  if (!Object.keys(f).length) return;
  const { sql, values } = db.setClause(f);
  await db.query(`UPDATE ${table} SET ${sql} WHERE id = $${values.length + 1}`, [...values, id]);
}
const remove = async (table, id) => (await db.query(`DELETE FROM ${table} WHERE id = $1`, [id])).rowCount > 0;

// ---------- POSTERS ----------
const listPosters = () => db.rows("SELECT * FROM posters ORDER BY created_at DESC");
const getPosterById = (id) => db.one("SELECT * FROM posters WHERE id = $1", [id]);
async function createPoster({ username, location, text, image_url }) {
  const r = await db.one("INSERT INTO posters (username, location, text, image_url) VALUES ($1, $2, $3, $4) RETURNING id", [username, location || null, text, image_url || null]);
  return r.id;
}
const updatePoster = (id, { username, location, text, image_url }) => patch("posters", id, { username, location, text, image_url });
const deletePoster = (id) => remove("posters", id);

// ---------- ANNOUNCEMENTS (exposed as "notifications" by the public feed) ----------
const listNotifications = () => db.rows("SELECT * FROM announcements ORDER BY created_at DESC");
const getNotificationById = (id) => db.one("SELECT * FROM announcements WHERE id = $1", [id]);
async function createNotification({ title, description, image_url, link }) {
  const r = await db.one("INSERT INTO announcements (title, description, image_url, link) VALUES ($1, $2, $3, $4) RETURNING id", [title, description || null, image_url || null, link || null]);
  return r.id;
}
const updateNotification = (id, { title, description, image_url, link }) => patch("announcements", id, { title, description, image_url, link });
const deleteNotification = (id) => remove("announcements", id);

module.exports = {
  listPosters, getPosterById, createPoster, updatePoster, deletePoster,
  listNotifications, getNotificationById, createNotification, updateNotification, deleteNotification,
};
