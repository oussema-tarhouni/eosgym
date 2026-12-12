const db = require("../config/database");

const getWeekSummary = (userId, since) => db.one(
  `SELECT COUNT(*) AS workouts, COALESCE(SUM(calories_burned), 0) AS calories
   FROM workouts WHERE user_id = $1 AND performed_at >= $2`,
  [userId, since]
);
async function getDistinctDays(userId, since) {
  const rows = await db.rows("SELECT DISTINCT performed_at FROM workouts WHERE user_id = $1 AND performed_at >= $2 ORDER BY performed_at DESC", [userId, since]);
  return rows.map((r) => r.performed_at);
}

module.exports = { getWeekSummary, getDistinctDays };
