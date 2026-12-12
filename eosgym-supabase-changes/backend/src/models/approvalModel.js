const db = require("../config/database");

const listPendingUsers = () => db.rows(`
  SELECT u.id, u.name, u.email, u.phone, u.preferred_category,
         m.id AS membership_id, mp.name AS plan_name, mp.price, mp.duration_months,
         m.created_at AS requested_at
  FROM users u
  JOIN memberships m ON m.user_id = u.id AND m.status = 'pending'
  JOIN membership_plans mp ON mp.id = m.plan_id
  WHERE u.status = 'pending_approval'
  ORDER BY m.created_at ASC
`);

const approve = (userId) => db.tx(async (c) => {
  const { rows: [membership] } = await c.query(
    "SELECT m.id, mp.duration_months FROM memberships m JOIN membership_plans mp ON mp.id = m.plan_id WHERE m.user_id = $1 AND m.status = 'pending' LIMIT 1",
    [userId]
  );
  if (!membership) return false;
  await c.query(
    "UPDATE memberships SET status = 'active', started_at = public.tunis_today(), renews_at = (public.tunis_today() + make_interval(months => $1))::date WHERE id = $2",
    [membership.duration_months, membership.id]
  );
  await c.query("UPDATE users SET status = 'approved' WHERE id = $1", [userId]);
  return true;
});

const reject = (userId) => db.tx(async (c) => {
  await c.query("UPDATE memberships SET status = 'cancelled' WHERE user_id = $1 AND status = 'pending'", [userId]);
  const r = await c.query("UPDATE users SET status = 'rejected' WHERE id = $1", [userId]);
  return r.rowCount > 0;
});

module.exports = { listPendingUsers, approve, reject };
