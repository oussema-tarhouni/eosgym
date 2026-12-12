const db = require("../config/database");

const getActiveForUser = (userId) => db.one(
  `SELECT m.*, p.name AS plan_name, p.classes_per_month
   FROM memberships m
   JOIN membership_plans p ON p.id = m.plan_id
   WHERE m.user_id = $1 AND m.status = 'active'
   ORDER BY m.created_at DESC LIMIT 1`,
  [userId]
);
const incrementClassesUsed = (membershipId) =>
  db.query("UPDATE memberships SET classes_used_this_month = classes_used_this_month + 1 WHERE id = $1", [membershipId]);

module.exports = { getActiveForUser, incrementClassesUsed };
