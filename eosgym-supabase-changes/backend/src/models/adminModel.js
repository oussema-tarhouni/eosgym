const db = require("../config/database");

// ---------- generic helpers (all column names come from code-side whitelists) ----------
async function insert(table, data) {
  const cols = Object.keys(data);
  const r = await db.one(
    `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
    cols.map((c) => data[c])
  );
  return r.id;
}
// Updates only the keys whose value !== undefined; `blankToNull` turns "" into NULL.
async function patch(table, id, map, { blankToNull = false } = {}) {
  const f = {};
  for (const [k, v] of Object.entries(map)) if (v !== undefined) f[k] = blankToNull && v === "" ? null : v;
  if (!Object.keys(f).length) return;
  const { sql, values } = db.setClause(f);
  await db.query(`UPDATE ${table} SET ${sql} WHERE id = $${values.length + 1}`, [...values, id]);
}
const remove = async (table, id) => (await db.query(`DELETE FROM ${table} WHERE id = $1`, [id])).rowCount > 0;
const pick = (d, keys) => Object.fromEntries(keys.map((k) => [k, d[k]]));

const TUNIS_DAY = "public.tunis_today()";

// ---------- STATS ----------
async function getStats() {
  const one = async (sql) => (await db.one(sql)).n || 0;
  const gender = await db.rows("SELECT COALESCE(gender,'unknown') AS gender, COUNT(*) AS n FROM users WHERE role <> 'admin' GROUP BY gender");
  const signups = await db.rows(
    `SELECT to_char(created_at AT TIME ZONE 'Africa/Tunis', 'YYYY-MM-DD') AS day, COUNT(*) AS n
     FROM users WHERE created_at >= ${TUNIS_DAY} - 13 GROUP BY 1 ORDER BY 1`
  );
  const recent = await db.rows("SELECT id, name, email, status, created_at FROM users ORDER BY created_at DESC LIMIT 6");
  const month = `date_trunc('month', ${TUNIS_DAY})::date`;
  return {
    users: await one("SELECT COUNT(*) AS n FROM users WHERE role <> 'admin'"),
    new_users_7d: await one("SELECT COUNT(*) AS n FROM users WHERE created_at >= now() - interval '7 days'"),
    pending_approvals: await one("SELECT COUNT(*) AS n FROM users WHERE status = 'pending_approval'"),
    trainers: await one("SELECT COUNT(*) AS n FROM trainers"),
    upcoming_classes: await one("SELECT COUNT(*) AS n FROM classes WHERE starts_at >= now()"),
    active_memberships: await one("SELECT COUNT(*) AS n FROM memberships WHERE status = 'active'"),
    expiring_7d: await one(`SELECT COUNT(*) AS n FROM memberships WHERE status = 'active' AND renews_at BETWEEN ${TUNIS_DAY} AND ${TUNIS_DAY} + 7`),
    bookings_today: await one(`SELECT COUNT(*) AS n FROM bookings b JOIN classes c ON c.id = b.class_id WHERE b.status='booked' AND (c.starts_at AT TIME ZONE 'Africa/Tunis')::date = ${TUNIS_DAY}`),
    pending_orders: await one("SELECT COUNT(*) AS n FROM orders WHERE status = 'pending'"),
    low_stock: await one("SELECT COUNT(*) AS n FROM products WHERE is_active = true AND stock <= 5"),
    membership_revenue_month: await one(`SELECT COALESCE(SUM(p.price),0) AS n FROM memberships m JOIN membership_plans p ON p.id = m.plan_id WHERE m.status IN ('active','expired') AND m.started_at >= ${month}`),
    store_revenue_month: await one(`SELECT COALESCE(SUM(total),0) AS n FROM orders WHERE status IN ('paid','fulfilled') AND created_at >= ${month}`),
    gender, signups, recent,
  };
}

// ---------- USERS ----------
const listUsers = () => db.rows(
  "SELECT id, name, email, phone, gender, age, height_cm, weight_kg, goals, experience, days_per_week, role, level, status, preferred_category, email_verified_at, created_at FROM users ORDER BY created_at DESC"
);

const USER_EDITABLE = ["name", "email", "phone", "role", "level", "status", "preferred_category", "gender", "age", "height_cm", "weight_kg", "goals", "experience", "days_per_week"];

function createUser(d, passwordHash) {
  return insert("users", {
    name: d.name, email: d.email, phone: d.phone || null, password_hash: passwordHash,
    role: d.role || "user", level: d.level || "Initiation", status: d.status || "approved", preferred_category: d.preferred_category || null,
    gender: d.gender || null, age: d.age || null, height_cm: d.height_cm || null, weight_kg: d.weight_kg || null,
    goals: d.goals || null, experience: d.experience || null, days_per_week: d.days_per_week || null,
  });
}
async function setUserPassword(id, passwordHash) {
  const r = await db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, id]);
  await db.query("UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [id]);
  return r.rowCount > 0;
}
async function broadcastNotification(message, userIds) {
  const r = userIds && userIds.length
    ? await db.query("INSERT INTO notifications (user_id, message) SELECT id, $1 FROM users WHERE id = ANY($2::int[])", [message, userIds.map(Number)])
    : await db.query("INSERT INTO notifications (user_id, message) SELECT id, $1 FROM users WHERE role <> 'admin' AND status = 'approved'", [message]);
  return r.rowCount;
}
const updateUser = (id, d) => patch("users", id, pick(d, USER_EDITABLE), { blankToNull: true });
const deleteUser = (id) => remove("users", id);

// ---------- TRAINERS ----------
const listTrainers = () => db.rows("SELECT * FROM trainers ORDER BY name");
const createTrainer = ({ name, specialty, avatar, bio }) => insert("trainers", { name, specialty: specialty || null, avatar: avatar || null, bio: bio || null });
const updateTrainer = (id, d) => patch("trainers", id, pick(d, ["name", "specialty", "avatar", "bio"]));
const deleteTrainer = (id) => remove("trainers", id);

// ---------- CLASSES ----------
const listClasses = () => db.rows(
  `SELECT c.*, t.name AS trainer_name,
          c.capacity - (SELECT COUNT(*) FROM bookings b WHERE b.class_id = c.id AND b.status='booked') AS spots_left
   FROM classes c JOIN trainers t ON t.id = c.trainer_id
   ORDER BY c.starts_at DESC`
);
const createClass = ({ trainer_id, name, category, location, level, starts_at, ends_at, capacity }) =>
  insert("classes", { trainer_id, name, category: category || null, location: location || null, level: level || null, starts_at, ends_at, capacity: capacity || 20 });
const updateClass = (id, d) => patch("classes", id, pick(d, ["trainer_id", "name", "category", "location", "level", "starts_at", "ends_at", "capacity"]));
const deleteClass = (id) => remove("classes", id);

// ---------- MEMBERSHIP PLANS ----------
const listPlans = () => db.rows("SELECT * FROM membership_plans ORDER BY price");
const createPlan = ({ name, price, classes_per_month, duration_months, is_active, category }) =>
  insert("membership_plans", { name, price, classes_per_month: classes_per_month || null, duration_months: duration_months || 1, is_active: is_active ?? true, category: category || null });
const updatePlan = (id, d) => patch("membership_plans", id, pick(d, ["name", "price", "classes_per_month", "duration_months", "is_active", "category"]));
const deletePlan = (id) => remove("membership_plans", id);

// ---------- MEMBERSHIPS ----------
const listMemberships = () => db.rows(
  `SELECT m.*, u.name AS user_name, u.email AS user_email, p.name AS plan_name
   FROM memberships m JOIN users u ON u.id = m.user_id JOIN membership_plans p ON p.id = m.plan_id
   ORDER BY m.created_at DESC`
);
const updateMembership = (id, d) => patch("memberships", id, {
  ...pick(d, ["status", "plan_id", "auto_renew", "classes_used_this_month"]),
  started_at: d.started_at || undefined, renews_at: d.renews_at || undefined,
});
const deleteMembership = (id) => remove("memberships", id);

// ---------- BOOKINGS ----------
const listBookings = () => db.rows(
  `SELECT b.id, b.status, b.created_at, u.name AS user_name, u.email AS user_email, c.name AS class_name, c.starts_at
   FROM bookings b JOIN users u ON u.id = b.user_id JOIN classes c ON c.id = b.class_id
   ORDER BY b.created_at DESC`
);
async function updateBookingStatus(id, status) {
  return (await db.query("UPDATE bookings SET status = $1 WHERE id = $2", [status, id])).rowCount > 0;
}

// ---------- STORE: PRODUCTS ----------
const listProducts = () => db.rows("SELECT * FROM products ORDER BY created_at DESC");
const createProduct = ({ name, category, description, price, stock, image_url, is_active }) =>
  insert("products", { name, category: category || null, description: description || null, price, stock: stock ?? 0, image_url: image_url || null, is_active: is_active ?? true });
const updateProduct = (id, d) => patch("products", id, pick(d, ["name", "category", "description", "price", "stock", "image_url", "is_active"]));
const deleteProduct = (id) => remove("products", id);

// ---------- STORE: ORDERS ----------
const listOrders = () => db.rows(
  "SELECT o.*, u.name AS user_name, u.email AS user_email FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC"
);
const getOrderItems = (orderId) => db.rows(
  "SELECT oi.*, p.name AS product_name FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1", [orderId]
);
async function updateOrderStatus(id, status) {
  return (await db.query("UPDATE orders SET status = $1 WHERE id = $2", [status, id])).rowCount > 0;
}

// Creates an order + its items in one transaction; prices/stock are looked up server-side.
const createOrder = (userId, items) => db.tx(async (c) => {
  let total = 0;
  const priced = [];
  for (const { product_id, quantity } of items) {
    const { rows: [product] } = await c.query("SELECT price, stock FROM products WHERE id = $1 FOR UPDATE", [product_id]);
    if (!product || product.stock < quantity) throw new Error(`Insufficient stock for product ${product_id}`);
    total += product.price * quantity;
    priced.push({ product_id, quantity, unit_price: product.price });
    await c.query("UPDATE products SET stock = stock - $1 WHERE id = $2", [quantity, product_id]);
  }
  const { rows: [order] } = await c.query("INSERT INTO orders (user_id, total, status) VALUES ($1, $2, 'pending') RETURNING id", [userId, total]);
  for (const p of priced) {
    await c.query("INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1, $2, $3, $4)", [order.id, p.product_id, p.quantity, p.unit_price]);
  }
  return order.id;
});

// ---------- POSTERS ----------
const listPosters = () => db.rows("SELECT * FROM posters ORDER BY created_at DESC");
const createPoster = ({ username, location, text, image_url }) => insert("posters", { username, location: location || null, text, image_url: image_url || null });
const updatePoster = (id, d) => patch("posters", id, pick(d, ["username", "location", "text", "image_url"]));
const deletePoster = (id) => remove("posters", id);

// ---------- CLASS CATEGORIES ----------
const listClassCategories = () => db.rows("SELECT * FROM class_categories ORDER BY sort_order, name");
const createClassCategory = ({ name, is_active, sort_order }) =>
  insert("class_categories", { name, is_active: is_active === undefined ? true : !!is_active, sort_order: sort_order || 0 });
const updateClassCategory = (id, { name, is_active, sort_order }) => patch("class_categories", id, {
  name, is_active: is_active === undefined ? undefined : !!is_active, sort_order: sort_order === undefined ? undefined : (sort_order || 0),
});
const deleteClassCategory = (id) => remove("class_categories", id);

// ---------- WORKOUTS ----------
const listWorkouts = () => db.rows(
  "SELECT w.*, u.name AS user_name FROM workouts w JOIN users u ON u.id = w.user_id ORDER BY w.performed_at DESC, w.id DESC"
);
const createWorkout = ({ user_id, class_id, type, duration_minutes, calories_burned, performed_at }) =>
  insert("workouts", { user_id, class_id: class_id || null, type: type || null, duration_minutes: duration_minutes || null, calories_burned: calories_burned || null, performed_at });
const updateWorkout = (id, d) => patch("workouts", id, pick(d, ["user_id", "class_id", "type", "duration_minutes", "calories_burned", "performed_at"]), { blankToNull: true });
const deleteWorkout = (id) => remove("workouts", id);

// ---------- DIET LOGS ----------
const listDietLogs = () => db.rows(
  "SELECT d.*, u.name AS user_name FROM diet_logs d JOIN users u ON u.id = d.user_id ORDER BY d.logged_at DESC, d.id DESC"
);
const createDietLog = ({ user_id, meal_type, description, calories, logged_at }) =>
  insert("diet_logs", { user_id, meal_type, description: description || null, calories: calories || null, logged_at });
const updateDietLog = (id, d) => patch("diet_logs", id, pick(d, ["user_id", "meal_type", "description", "calories", "logged_at"]), { blankToNull: true });
const deleteDietLog = (id) => remove("diet_logs", id);

// ---------- NOTIFICATIONS ----------
const listNotifications = () => db.rows(
  "SELECT n.*, u.name AS user_name FROM notifications n JOIN users u ON u.id = n.user_id ORDER BY n.created_at DESC, n.id DESC LIMIT 500"
);
const createNotification = ({ user_id, message, is_read }) => insert("notifications", { user_id, message, is_read: !!is_read });
const updateNotification = (id, { user_id, message, is_read }) => patch("notifications", id, {
  user_id, message, is_read: is_read === undefined ? undefined : !!is_read,
});
const deleteNotification = (id) => remove("notifications", id);

module.exports = {
  listClassCategories, createClassCategory, updateClassCategory, deleteClassCategory,
  listWorkouts, createWorkout, updateWorkout, deleteWorkout,
  listDietLogs, createDietLog, updateDietLog, deleteDietLog,
  listNotifications, createNotification, updateNotification, deleteNotification,
  getStats,
  listUsers, updateUser, deleteUser, createUser, setUserPassword, broadcastNotification,
  listTrainers, createTrainer, updateTrainer, deleteTrainer,
  listClasses, createClass, updateClass, deleteClass,
  listPlans, createPlan, updatePlan, deletePlan,
  listMemberships, updateMembership, deleteMembership,
  listBookings, updateBookingStatus,
  listProducts, createProduct, updateProduct, deleteProduct,
  listOrders, getOrderItems, updateOrderStatus, createOrder,
  listPosters, createPoster, updatePoster, deletePoster,
};
