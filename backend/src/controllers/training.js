const T = require("../models/trainingModel");

const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (err) { console.error("Erreur training:", err); res.status(err.status || 500).json({ error: err.message || "Erreur serveur" }); }
};

module.exports = {
  exercises: wrap(() => T.listExercises()),
  programs: wrap(() => T.listPrograms()),
  getPlan: wrap((req) => T.getPlan(req.userId)),
  savePlan: wrap(async (req) => {
    const p = req.body;
    if (!p || typeof p.programId !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(p.start || "")) {
      const e = new Error("Plan invalide"); e.status = 400; throw e;
    }
    await T.savePlan(req.userId, p);
    return { ok: true };
  }),
  deletePlan: wrap(async (req) => { await T.deletePlan(req.userId); return { ok: true }; }),
};
