// End-to-end smoke test (~65 checks). Start the API first with:
//   DATABASE_URL=postgresql://... JWT_SECRET=x ADMIN_SCRIPT_SECRET=scriptsecret ADMIN_GATE_USERNAME=gate ADMIN_GATE_PASSWORD=gatepass EMAIL_USER= EMAIL_PASS= RESEND_API_KEY= PORT=3999 node src/server.js
// against an EMPTY schema-only database (it creates users/classes/orders), then: node test/smoke.js
const B = "http://localhost:3999/api";
let fails = 0;
async function call(method, path, body, headers = {}) {
  const r = await fetch(B + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  return { s: r.status, j };
}
function ok(name, cond, extra) { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + name + (cond ? "" : "  -> " + JSON.stringify(extra).slice(0, 300))); }

(async () => {
  // admin gate
  const g = await call("POST", "/admin-gate/generate", null, { "x-admin-script-secret": "scriptsecret" });
  const v = await call("POST", "/admin-gate/verify", { code: g.j.code, username: "gate", password: "gatepass" });
  ok("admin gate", v.j?.adminToken, v);
  const A = { "X-Admin-Session": v.j.adminToken };

  const st0 = await call("GET", "/admin/stats", null, A); ok("admin stats", st0.s === 200 && st0.j.users === 0, st0);

  // seed trainer/plan/class via admin
  const plan = await call("POST", "/admin/plans", { name: "Gold", price: 120, classes_per_month: 2, duration_months: 3, category: "Pilates" }, A); ok("create plan", plan.s === 201 || plan.s === 200, plan);
  const tr = await call("POST", "/admin/trainers", { name: "Sara", specialty: "Pilates" }, A); ok("create trainer", tr.j?.id, tr);
  const start = new Date(Date.now() + 3600e3).toISOString(), end = new Date(Date.now() + 7200e3).toISOString();
  const cl = await call("POST", "/admin/classes", { trainer_id: tr.j.id, name: "Reformer", category: "Pilates", starts_at: start, ends_at: end, capacity: 1 }, A); ok("create class", cl.j?.id, cl);

  // user flow
  const reg = await call("POST", "/auth/register", { name: "Ali Test", email: "Ali@Test.com", phone: "20123456", password: "password123", gender: "male", age: 30, height_cm: 180, weight_kg: 80, goals: "Build Muscle", days_per_week: 4 });
  ok("register", reg.s === 201 && reg.j.token, reg);
  const dup = await call("POST", "/auth/register", { name: "Ali Test", email: "ali@test.com", phone: "20123457", password: "password123" }); ok("duplicate email 409", dup.s === 409, dup);
  const login = await call("POST", "/auth/login", { email: "ali@test.com", password: "password123" }); ok("login", login.s === 200 && login.j.token, login);
  const bad = await call("POST", "/auth/login", { email: "ali@test.com", password: "wrong" }); ok("bad login 401", bad.s === 401, bad);
  const H = { Authorization: "Bearer " + login.j.token };
  const me = await call("GET", "/auth/me", null, H); ok("me", me.j?.email === "ali@test.com" && me.j.status === "pending_category" && !me.j.password_hash, me);
  const upd = await call("PUT", "/auth/profile", { name: "Ali Renamed", age: 31 }, H); ok("update profile", upd.j?.name === "Ali Renamed" && upd.j.age === 31, upd);
  const plans = await call("GET", "/auth/plans", null, H); ok("plans list", Array.isArray(plans.j) && plans.j.length === 1, plans);
  const sub = await call("POST", "/auth/subscription", { category: "Pilates", planId: plan.j.id || plans.j[0].id }, H); ok("subscription", sub.s === 200, sub);
  const pend = await call("GET", "/admin/pending-approvals", null, A); ok("pending approvals", pend.j?.length === 1, pend);
  const book0 = await call("POST", `/classes/${cl.j.id}/book`, null, H); ok("book before approval 403", book0.s === 403, book0);
  const ap = await call("POST", `/admin/users/${reg.j.user.id}/approve`, null, A); ok("approve", ap.s === 200, ap);
  const ms = await call("GET", "/admin/memberships", null, A); ok("membership active + dates", ms.j?.[0]?.status === "active" && /^\d{4}-\d{2}-\d{2}$/.test(ms.j[0].renews_at), ms.j?.[0]);

  const lst = await call("GET", "/classes?from=" + encodeURIComponent(new Date().toISOString()) + "&to=" + encodeURIComponent(new Date(Date.now() + 864e5).toISOString()), null, H);
  ok("class list spots_left=1", lst.j?.[0]?.spots_left === 1, lst);
  const bk = await call("POST", `/classes/${cl.j.id}/book`, null, H); ok("book", bk.s === 201, bk);
  const bk2 = await call("POST", `/classes/${cl.j.id}/book`, null, H); ok("double book 409", bk2.s === 409, bk2);
  const mine = await call("GET", "/classes/bookings", null, H); ok("my bookings", mine.j?.length === 1 && mine.j[0].trainer_name === "Sara", mine);
  const home = await call("GET", "/dashboard/home", null, H); ok("dashboard", home.s === 200 && home.j.membership?.classes_used_this_month === 1 && home.j.week.workouts === 0, home);
  const cn = await call("DELETE", `/classes/${cl.j.id}/book`, null, H); ok("cancel booking", cn.s === 200, cn);

  // diet / meals
  const d = await call("GET", "/diet/me", null, H); ok("diet me (kcal computed)", d.s === 200 && d.j.kcal > 0, d);
  const ds = await call("PUT", "/diet/me", { goal: "bulk", weight_kg: 82 }, H); ok("diet save", ds.s === 200 && ds.j.goal === "bulk", ds);
  const day = new Date().toISOString().slice(0, 10);
  const pl = await call("GET", "/diet/plan?day=" + day, null, H); ok("meal plan", pl.s === 200 && pl.j.meals?.length > 0, pl);
  const ck = await call("POST", "/diet/meals/check", { day, meal: pl.j.meals[0].key, eaten: true }, H); ok("meal check", ck.s === 200, ck);
  const ck2 = await call("POST", "/diet/meals/check", { day, meal: pl.j.meals[0].key, eaten: true }, H); ok("meal check upsert", ck2.s === 200, ck2);
  const w = await call("POST", "/diet/weight", { day, weight_kg: "81,5" }, H); ok("log weight", w.s === 200, w);
  const pr = await call("GET", "/diet/progress?day=" + day, null, H); ok("progress", pr.s === 200 && pr.j.week.length === 7 && pr.j.today.kcal > 0 && pr.j.weights[0]?.weight === 81.5, pr);

  // training
  const ex = await call("GET", "/training/exercises", null, H); ok("exercises", ex.j?.length === 80, ex.s);
  const pg = await call("GET", "/training/programs", null, H); ok("programs ordered + days parsed", pg.j?.[0]?.level === "Beginner" && Array.isArray(pg.j[0].days), pg.j?.[0]);
  const sp = await call("PUT", "/training/plan", { programId: pg.j[0].id, start: day, reminder: { h: 7, m: 30 }, checkins: { a: 1 }, ticks: {}, notified: [] }, H); ok("save plan", sp.s < 300, sp);
  const gp = await call("GET", "/training/plan", null, H); ok("get plan", gp.j?.reminder?.h === 7 && gp.j.checkins.a === 1, gp);
  const sp2 = await call("PUT", "/training/plan", { programId: pg.j[0].id, start: day, reminder: { h: 9, m: 0 } }, H); const gp2 = await call("GET", "/training/plan", null, H); ok("plan upsert", gp2.j?.reminder?.h === 9, gp2);

  // store
  const pd = await call("POST", "/admin/products", { name: "Shaker", price: 15.5, stock: 3, category: "Gear" }, A); ok("create product", pd.s === 201 || pd.s === 200, pd);
  const pl2 = await call("GET", "/store/products", null, H); ok("active products", pl2.j?.length === 1 && pl2.j[0].is_active === true, pl2);
  const co = await call("POST", "/store/orders", { items: [{ product_id: pl2.j[0].id, quantity: 2 }] }, H); ok("checkout", co.s === 201 || co.s === 200, co);
  const co2 = await call("POST", "/store/orders", { items: [{ product_id: pl2.j[0].id, quantity: 5 }] }, H); ok("checkout insufficient stock fails", co2.s >= 400, co2);
  const mo = await call("GET", "/store/orders/mine", null, H); ok("my orders w/ items", mo.j?.[0]?.items?.length === 1 && mo.j[0].items[0].product_name === "Shaker", mo);

  // content + notifications
  const po = await call("POST", "/admin/posters", { username: "eos", text: "hello" }, A); ok("poster", po.s === 201, po);
  const an = await call("POST", "/admin/announcements", { title: "News" }, A); ok("announcement", an.s === 201, an);
  const bc = await call("POST", "/admin/notifications", { user_id: reg.j.user.id, message: "Hi" }, A); ok("notification", bc.s < 300, bc);
  const mn = await call("GET", "/content/my-notifications", null, H); ok("my notifications", mn.j?.length >= 1 && mn.j[0].is_read === false, mn);
  const rd = await call("POST", "/content/my-notifications/read", null, H); const mn2 = await call("GET", "/content/my-notifications", null, H); ok("mark read", mn2.j.every((n) => n.is_read === true), mn2);

  // admin CRUD misc
  for (const p of ["users", "trainers", "classes", "class-categories", "plans", "memberships", "bookings", "workouts", "diet-logs", "exercises", "programs", "foods", "products", "orders", "notifications", "posters", "announcements"]) {
    const r = await call("GET", "/admin/" + p, null, A); ok("admin list " + p, r.s === 200 && Array.isArray(r.j), r);
  }
  const cu = await call("POST", "/admin/users", { name: "Dup", email: "ali@test.com", password: "password123" }, A); ok("admin dup user -> 409", cu.s === 409, cu);
  const ob = await call("POST", "/admin/exercises", { name: "Test Move", grp: "Chest", part: "Mid", is_active: true }, A); ok("admin create exercise", ob.s === 201, ob);
  const nt = await call("POST", "/admin/notifications/send", { message: "All hands" }, A); ok("broadcast send", nt.s < 300, nt);
  const wk = await call("POST", "/admin/workouts", { user_id: reg.j.user.id, type: "Run", calories_burned: 300, performed_at: day }, A); ok("create workout", wk.s === 201, wk);
  const home2 = await call("GET", "/dashboard/home", null, H); ok("dashboard week stats", home2.j?.week?.workouts === 1 && Number(home2.j.week.calories_burned) === 300, home2.j?.week);
  const st = await call("GET", "/admin/stats", null, A); ok("admin stats after", st.s === 200 && st.j.users === 1 && st.j.active_memberships === 1, st);

  // session / refresh / logout
  const lo = await call("POST", "/auth/logout", null, H); ok("logout", lo.s === 200, lo);
  const me2 = await call("GET", "/auth/me", null, H); ok("revoked token rejected", me2.s === 401, me2);

  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
})();
