const db = require("../config/database");

const SPOTS = "c.capacity - (SELECT COUNT(*) FROM bookings b WHERE b.class_id = c.id AND b.status = 'booked') AS spots_left";

async function getUpcoming({ from, to } = {}) {
  const start = from || new Date();
  const end = to || new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return db.rows(
    `SELECT c.*, t.name AS trainer_name, ${SPOTS}
     FROM classes c JOIN trainers t ON t.id = c.trainer_id
     WHERE c.starts_at BETWEEN $1 AND $2
     ORDER BY c.starts_at`,
    [start, end]
  );
}
const findById = (id) => db.one(
  `SELECT c.*, t.name AS trainer_name, ${SPOTS} FROM classes c JOIN trainers t ON t.id = c.trainer_id WHERE c.id = $1`,
  [id]
);

module.exports = { getUpcoming, findById };
