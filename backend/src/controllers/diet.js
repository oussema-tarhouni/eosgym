const Diet = require("../models/dietModel");
const Meal = require("../models/mealModel");

const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (err) { console.error("Erreur diet:", err); res.status(err.status || 500).json({ error: err.message || "Erreur serveur" }); }
};

module.exports = {
  me: wrap((req) => Diet.getForUser(req.userId)),
  saveMe: wrap((req) => Diet.save(req.userId, req.body || {})),
  plan: wrap((req) => Meal.plan(req.userId, req.query.day || new Date().toISOString().slice(0, 10), req.query.variant !== undefined ? Number(req.query.variant) : undefined)),
  checkMeal: wrap((req) => Meal.checkMeal(req.userId, req.body || {})),
  progress: wrap((req) => Meal.progress(req.userId, req.query.day)),
  logWeight: wrap((req) => Meal.logWeight(req.userId, req.body || {})),
  // admin (one row per member, id = user id)
  adminList: wrap(() => Diet.listAll()),
  adminUpdate: wrap(async (req) => { await Diet.save(Number(req.params.id), req.body || {}); return { message: "OK" }; }),
  adminReset: wrap(async (req) => { await Diet.reset(Number(req.params.id)); return { message: "OK" }; }),
};
