const db = require("../config/database");

const listActiveProducts = (category) => category
  ? db.rows("SELECT * FROM products WHERE is_active = true AND category = $1 ORDER BY created_at DESC", [category])
  : db.rows("SELECT * FROM products WHERE is_active = true ORDER BY created_at DESC");

async function listOrdersForUser(userId) {
  const orders = await db.rows("SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC", [userId]);
  for (const order of orders) {
    order.items = await db.rows(
      "SELECT oi.*, p.name AS product_name FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1",
      [order.id]
    );
  }
  return orders;
}

module.exports = { listActiveProducts, listOrdersForUser };
