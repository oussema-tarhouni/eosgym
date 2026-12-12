const db = require("../config/database");

async function add(jti, expiresAt) {
  await db.query("INSERT INTO revoked_access_tokens (jti, expires_at) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING", [jti, expiresAt]);
  await cleanupExpired();
}
async function isRevoked(jti) {
  return (await db.query("SELECT 1 FROM revoked_access_tokens WHERE jti = $1", [jti])).rowCount > 0;
}
const cleanupExpired = () => db.query("DELETE FROM revoked_access_tokens WHERE expires_at < now()");

module.exports = { add, isRevoked };
