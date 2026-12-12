const db = require("../config/database");

const listPlans = () => db.rows(
  "SELECT id, name, price, classes_per_month, duration_months, category FROM membership_plans WHERE is_active = true ORDER BY duration_months ASC"
);

async function submit(userId, category, planId) {
  const plan = await db.one("SELECT id, category FROM membership_plans WHERE id = $1 AND is_active = true", [planId]);
  if (!plan) return { error: "Formule invalide" };
  if (plan.category && plan.category !== category) return { error: "Cette formule n'appartient pas à cette catégorie" };

  await db.tx(async (c) => {
    await c.query("UPDATE users SET preferred_category = $1, status = 'pending_approval' WHERE id = $2", [category, userId]);
    await c.query("INSERT INTO memberships (user_id, plan_id, status, started_at) VALUES ($1, $2, 'pending', NULL)", [userId, planId]);
  });
  return {};
}

module.exports = { listPlans, submit };
