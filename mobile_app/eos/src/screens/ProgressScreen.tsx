import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, cardShadow } from '../theme/dark';
import { dietApi } from '../api/diet';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

type Item = { id: string; name: string; grams: number; pieces: number | null; unit: string | null; kcal: number; protein: number; carbs: number; fat: number };
type Meal = { key: string; label: string; items: Item[]; kcal: number; protein: number; carbs: number; fat: number };
type Macros = { kcal: number; protein: number; carbs: number; fat: number };

const Bar = ({ label, got, goal, unit, color }: { label: string; got: number; goal: number; unit: string; color: string }) => (
  <View style={{ gap: 4 }}>
    <View style={s.barHead}><Text style={s.barLabel2}>{label}</Text><Text style={s.barVal}>{got} / {goal} {unit}</Text></View>
    <View style={s.track}><View style={[s.fillBar, { width: `${Math.min(goal ? got / goal : 0, 1) * 100}%`, backgroundColor: color }]} /></View>
  </View>
);

export default function ProgressScreen({ onBack, active = true }: { onBack?: () => void; active?: boolean }) {
  const day = ymd();
  const [prog, setProg] = useState<any>(null);
  const [plan, setPlan] = useState<{ targets: Macros | null; meals: Meal[]; totals: Macros | null; eaten: Record<string, boolean>; variant: number } | null>(null);
  const [weight, setWeight] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback((variant?: number) => {
    Promise.all([dietApi.progress(day), dietApi.plan(day, variant)])
      .then(([p, m]) => { setProg(p.data); setPlan(m.data); setErr(''); })
      .catch(() => setErr('Could not load your progress.'));
  }, [day]);
  // reload every time the screen is opened (the diet may have changed)
  useEffect(() => { if (active) load(); }, [active]);

  const addEntry = async () => {
    if (!parseFloat(weight.replace(',', '.'))) return;
    setBusy(true);
    try { await dietApi.logWeight(day, weight); setWeight(''); load(plan?.variant); }
    catch (e: any) { Alert.alert('Could not save', e?.response?.data?.error || 'Please try again.'); }
    finally { setBusy(false); }
  };

  const toggle = async (m: Meal) => {
    if (!plan) return;
    const eaten = !plan.eaten[m.key];
    setPlan({ ...plan, eaten: { ...plan.eaten, [m.key]: eaten } });
    try { await dietApi.checkMeal({ day, meal: m.key, eaten, variant: plan.variant }); const p = await dietApi.progress(day); setProg(p.data); }
    catch { load(plan.variant); }
  };

  if (!prog || !plan) return <View style={s.widget}><Text style={s.logDate}>{err || 'Loading your progress…'}</Text></View>;

  const log: { day: string; weight: number }[] = prog.weights;
  const first = log[0]?.weight ?? 0;
  const last = log[log.length - 1]?.weight ?? prog.start_weight ?? 0;
  const change = log.length > 1 ? (last - first).toFixed(1) : '0.0';
  const maxW = Math.max(...log.map((l) => l.weight), 0);
  const minW = Math.min(...log.map((l) => l.weight), maxW);
  const t: Macros | null = prog.targets;
  const maxWeek = Math.max(t?.kcal ?? 0, ...prog.week.map((w: any) => w.kcal), 1);

  return (
    <View style={{ gap: 16 }}>
      <View style={s.statsRow}>
        <View style={s.stat}><Text style={s.statN}>{last || '—'}{last ? 'kg' : ''}</Text><Text style={s.statL}>Current</Text></View>
        <View style={s.stat}><Text style={[s.statN, { color: last < first ? colors.green : colors.goldLight }]}>{change}kg</Text><Text style={s.statL}>Change</Text></View>
        <View style={s.stat}><Text style={s.statN}>{log.length}</Text><Text style={s.statL}>Entries</Text></View>
      </View>

      {t ? (
        <View style={s.widget}>
          <Text style={s.widgetTitle}>Today vs your diet targets</Text>
          <Bar label="Calories" got={prog.today.kcal} goal={t.kcal} unit="kcal" color={colors.gold} />
          <Bar label="Protein" got={prog.today.protein} goal={t.protein} unit="g" color={colors.greenLight} />
          <Bar label="Carbs" got={prog.today.carbs} goal={t.carbs} unit="g" color={colors.goldLight} />
          <Bar label="Fat" got={prog.today.fat} goal={t.fat} unit="g" color={colors.gray} />
        </View>
      ) : (
        <View style={s.widget}><Text style={s.logDate}>Add your age, height and weight in Diet to get your targets.</Text></View>
      )}

      <View style={s.widget}>
        <Text style={s.widgetTitle}>Calories this week</Text>
        <View style={s.chartRow}>
          {prog.week.map((w: any) => (
            <View key={w.day} style={s.barCol}>
              <View style={[s.bar, { height: 6 + (w.kcal / maxWeek) * 74, opacity: w.kcal ? 1 : 0.25 }]} />
              <Text style={s.barLabel}>{w.day.slice(8)}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={s.widget}>
        <Text style={s.widgetTitle}>Weight over time</Text>
        {log.length ? (
          <View style={s.chartRow}>
            {log.slice(-8).map((l, i) => {
              const range = Math.max(maxW - minW, 1);
              return (
                <View key={i} style={s.barCol}>
                  <View style={[s.bar, { height: 10 + ((l.weight - minW) / range) * 70 }]} />
                  <Text style={s.barLabel}>{l.day.slice(5)}</Text>
                </View>
              );
            })}
          </View>
        ) : <Text style={s.logDate}>Log your first weight below.</Text>}
      </View>

      <View style={s.widget}>
        <Text style={s.widgetTitle}>Log today's weight</Text>
        <View style={s.formRow}>
          <TextInput style={s.input} placeholder="e.g. 72.5" placeholderTextColor={colors.grayDim} keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
          <TouchableOpacity style={[s.saveBtn, busy && { opacity: 0.6 }]} onPress={addEntry} disabled={busy}>
            <Text style={s.saveBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
        {log.slice().reverse().slice(0, 10).map((l, i) => (
          <View key={i} style={s.logRow}>
            <Text style={s.logDate}>{l.day}</Text>
            <Text style={s.logWeight}>{l.weight} kg</Text>
          </View>
        ))}
      </View>

      {!!plan.meals.length && (
        <>
          <View style={s.mealHead}>
            <Text style={s.sectionTitle}>TODAY'S MEAL PLAN</Text>
            <TouchableOpacity style={s.swap} onPress={() => load(plan.variant + 1)}>
              <Feather name="refresh-cw" size={13} color={colors.goldLight} /><Text style={s.swapT}>New ideas</Text>
            </TouchableOpacity>
          </View>
          <View style={{ gap: 10 }}>
            {plan.meals.map((m) => (
              <View key={m.key} style={[s.mealBox, plan.eaten[m.key] && { borderColor: colors.greenLight }]}>
                <View style={s.mealTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.mealName}>{m.label}</Text>
                    <Text style={s.mealKcal}>{m.kcal} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g</Text>
                  </View>
                  <TouchableOpacity style={[s.check, plan.eaten[m.key] && { backgroundColor: colors.greenLight }]} onPress={() => toggle(m)}>
                    <Feather name="check" size={16} color={plan.eaten[m.key] ? colors.black : colors.gray} />
                  </TouchableOpacity>
                </View>
                {m.items.map((it) => (
                  <View key={it.id} style={s.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.mealItem}>{it.name}</Text>
                      <Text style={s.itemSub}>P {it.protein}g · C {it.carbs}g · F {it.fat}g · {it.kcal} kcal</Text>
                    </View>
                    <Text style={s.grams}>{it.grams} g{it.pieces && it.unit ? ` (${it.pieces} ${it.unit})` : ''}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  back: { color: colors.gray, fontSize: 13 },
  title: { color: colors.white, fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  stat: { flex: 1, backgroundColor: colors.charcoal2, ...cardShadow, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, alignItems: 'center' },
  statN: { color: colors.white, fontSize: 16, fontWeight: '700' },
  statL: { color: colors.gray, fontSize: 10.5, marginTop: 2 },
  widget: { backgroundColor: colors.charcoal2, ...cardShadow, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 16, gap: 10 },
  widgetTitle: { color: colors.white, fontSize: 14, fontWeight: '600' },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 100, paddingTop: 10 },
  barCol: { alignItems: 'center', gap: 6 },
  bar: { width: 18, borderRadius: 5, backgroundColor: colors.gold },
  barLabel: { color: colors.grayDim, fontSize: 9 },
  formRow: { flexDirection: 'row', gap: 10 },
  input: { flex: 1, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: colors.white },
  saveBtn: { backgroundColor: colors.gold, borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  saveBtnText: { color: colors.black, fontWeight: '700', fontSize: 13 },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: 'rgba(245,244,240,0.07)' },
  logDate: { color: colors.gray, fontSize: 12 },
  logWeight: { color: colors.white, fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '600', letterSpacing: 0.4 },
  mealCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.charcoal2, ...cardShadow, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14 },
  mealName: { color: colors.goldLight, fontSize: 12, fontWeight: '700' },
  mealItem: { color: colors.white, fontSize: 13, marginTop: 2 },
  mealKcal: { color: colors.gray, fontSize: 12, marginTop: 2 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel2: { color: colors.gray, fontSize: 12 },
  barVal: { color: colors.white, fontSize: 12, fontWeight: '700' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(245,244,240,0.08)', overflow: 'hidden' },
  fillBar: { height: '100%', borderRadius: 4 },
  mealHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  swap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swapT: { color: colors.goldLight, fontSize: 12, fontWeight: '700' },
  mealBox: { backgroundColor: colors.charcoal2, ...cardShadow, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, gap: 8 },
  mealTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(245,244,240,0.08)', alignItems: 'center', justifyContent: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(245,244,240,0.07)' },
  itemSub: { color: colors.gray, fontSize: 11, marginTop: 1 },
  grams: { color: colors.goldLight, fontSize: 13, fontWeight: '700' },
});
