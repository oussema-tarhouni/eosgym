const db = require("../config/database");

async function create(userId, classId) {
  const r = await db.one("INSERT INTO bookings (user_id, class_id, status) VALUES ($1, $2, 'booked') RETURNING id", [userId, classId]);
  return r.id;
}
const findActive = (userId, classId) =>
  db.one("SELECT * FROM bookings WHERE user_id = $1 AND class_id = $2 AND status = 'booked'", [userId, classId]);

async function cancel(userId, classId) {
  const r = await db.query("UPDATE bookings SET status = 'cancelled' WHERE user_id = $1 AND class_id = $2 AND status = 'booked'", [userId, classId]);
  return r.rowCount > 0;
}

async function getForUser(userId, { from, to } = {}) {
  const params = [userId];
  let dateFilter = "";
  if (from && to) { dateFilter = " AND c.starts_at BETWEEN $2 AND $3"; params.push(from, to); }
  return db.rows(
    `SELECT b.id AS booking_id, b.status, c.*, t.name AS trainer_name
     FROM bookings b
     JOIN classes c ON c.id = b.class_id
     JOIN trainers t ON t.id = c.trainer_id
     WHERE b.user_id = $1 AND b.status = 'booked'${dateFilter}
     ORDER BY c.starts_at`,
    params
  );
}

module.exports = { create, findActive, cancel, getForUser };
