// Mifflin-St Jeor BMR × activity × goal. Same formulas as the mobile Diet screen.
const CAL_MULT = { cut: 0.8, maintain: 1, bulk: 1.15 };
const PROTEIN_PER_KG = { cut: 2.2, maintain: 2.0, bulk: 1.8 };
const ACTIVITY = [1.2, 1.375, 1.55, 1.725, 1.9];

function defaultGoal(goals) {
  const g = String(goals || "").split(",")[0].toLowerCase(); // first listed goal wins
  if (/lose|loss|cut|fat|slim/.test(g)) return "cut";
  if (/build|muscle|gain|bulk|mass/.test(g)) return "bulk";
  return "maintain";
}

function defaultActivity(days) {
  const d = Number(days);
  if (!Number.isFinite(d) || d <= 0) return 1.55;
  return d <= 1 ? 1.2 : d === 2 ? 1.375 : d <= 4 ? 1.55 : d <= 6 ? 1.725 : 1.9;
}

function calculate({ gender, age, height_cm, weight_kg, goal, activity }) {
  const a = Number(age), h = Number(height_cm), w = Number(weight_kg);
  if (!a || !h || !w) return null;
  const bmr = gender === "female" ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5;
  const kcal = Math.round(bmr * Number(activity) * CAL_MULT[goal]);
  const protein = Math.round(w * PROTEIN_PER_KG[goal]);
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  return { kcal, protein, fat, carbs };
}

module.exports = { calculate, defaultGoal, defaultActivity, ACTIVITY, GOALS: Object.keys(CAL_MULT) };
