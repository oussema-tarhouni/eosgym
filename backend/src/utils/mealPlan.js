// Builds a day of meals that matches the member's kcal/protein targets.
// Each template = foods with a share of the meal's calories; a lean "booster" food closes any protein gap.
const MEALS = [
  { key: "breakfast", label: "Breakfast", share: 0.25, boost: ["whey", "egg"] },
  { key: "lunch", label: "Lunch", share: 0.35, boost: ["chicken", "tuna"] },
  { key: "snack", label: "Snack", share: 0.10, boost: ["whey", "greek-yogurt"] },
  { key: "dinner", label: "Dinner", share: 0.30, boost: ["chicken", "salmon"] },
];

const TEMPLATES = {
  breakfast: [
    [["oats", 0.45], ["milk-skim", 0.08], ["banana", 0.27], ["peanut-butter", 0.20]],
    [["egg", 0.30], ["bread", 0.35], ["avocado", 0.20], ["apple", 0.15]],
    [["greek-yogurt", 0.35], ["oats", 0.25], ["banana", 0.15], ["honey", 0.10], ["almonds", 0.15]],
  ],
  lunch: [
    [["chicken", 0.35], ["rice", 0.45], ["broccoli", 0.05], ["olive-oil", 0.15]],
    [["beef", 0.35], ["pasta", 0.45], ["salad", 0.03], ["olive-oil", 0.15]],
    [["tuna", 0.30], ["potato", 0.50], ["salad", 0.03], ["olive-oil", 0.12]],
  ],
  snack: [
    [["greek-yogurt", 0.50], ["almonds", 0.25], ["apple", 0.25]],
    [["cottage-cheese", 0.40], ["banana", 0.30], ["peanut-butter", 0.30]],
    [["whey", 0.30], ["banana", 0.40], ["almonds", 0.30]],
  ],
  dinner: [
    [["salmon", 0.40], ["quinoa", 0.40], ["salad", 0.03], ["olive-oil", 0.15]],
    [["chicken", 0.35], ["sweet-potato", 0.45], ["broccoli", 0.08], ["olive-oil", 0.12]],
    [["lentils", 0.50], ["egg", 0.25], ["salad", 0.03], ["olive-oil", 0.20]],
  ],
};

const per = (f, g) => ({ kcal: (f.kcal * g) / 100, protein: (f.protein * g) / 100, carbs: (f.carbs * g) / 100, fat: (f.fat * g) / 100 });
const step = (f) => (f.id === "olive-oil" ? 1 : f.unit_g && f.unit_g >= 25 && f.id !== "whey" ? Math.max(1, Math.round(f.unit_g)) : 5);
const snap = (f, g) => { const s = step(f); return Math.max(s, Math.round(g / s) * s); };

function buildMeal(def, targets, foods, variant, idx) {
  const list = TEMPLATES[def.key];
  const tpl = list[(variant + idx) % list.length].filter(([id]) => foods[id]);
  const boosterId = def.boost.map((b) => b).filter((b) => foods[b]).find((b) => !tpl.some(([id]) => id === b)) || def.boost.find((b) => foods[b]);
  const kcal = targets.kcal * def.share, protein = targets.protein * def.share;
  const booster = boosterId ? foods[boosterId] : null;
  const shareSum = tpl.reduce((a, [, s]) => a + s, 0) || 1;

  let boostG = 0, items = [];
  for (let i = 0; i < 3; i++) {
    const baseKcal = Math.max(kcal - (booster ? per(booster, boostG).kcal : 0), kcal * 0.3);
    items = tpl.map(([id, s]) => ({ f: foods[id], g: ((baseKcal * s) / shareSum / foods[id].kcal) * 100 }));
    const gotP = items.reduce((a, x) => a + per(x.f, x.g).protein, 0);
    const gap = protein - gotP;
    boostG = booster && gap > 8 ? Math.min((gap / booster.protein) * 100, ((kcal * 0.6) / booster.kcal) * 100) : 0;
  }
  const rows = items.map((x) => ({ f: x.f, g: snap(x.f, x.g) }));
  if (booster && boostG >= 10) {
    const ex = rows.find((r) => r.f.id === booster.id);
    if (ex) ex.g += snap(booster, boostG); else rows.push({ f: booster, g: snap(booster, boostG) });
  }
  const outItems = rows.map(({ f, g }) => {
    const m = per(f, g);
    return {
      id: f.id, name: f.name, grams: g,
      pieces: f.unit_g ? Math.round((g / f.unit_g) * 10) / 10 : null, unit: f.unit_name || null,
      kcal: Math.round(m.kcal), protein: Math.round(m.protein * 10) / 10, carbs: Math.round(m.carbs * 10) / 10, fat: Math.round(m.fat * 10) / 10,
    };
  });
  const sum = (k) => Math.round(outItems.reduce((a, i) => a + i[k], 0));
  return { key: def.key, label: def.label, items: outItems, kcal: sum("kcal"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") };
}

function buildPlan(targets, foodRows, variant = 0) {
  const foods = Object.fromEntries(foodRows.map((f) => [f.id, { ...f, kcal: +f.kcal, protein: +f.protein, carbs: +f.carbs, fat: +f.fat, unit_g: f.unit_g != null ? +f.unit_g : null }]));
  const meals = MEALS.map((m, i) => buildMeal(m, targets, foods, variant, i));
  const t = (k) => meals.reduce((a, m) => a + m[k], 0);
  return { meals, totals: { kcal: t("kcal"), protein: t("protein"), carbs: t("carbs"), fat: t("fat") } };
}

module.exports = { buildPlan, MEALS };
