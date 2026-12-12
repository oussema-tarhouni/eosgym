const db = require("../config/database");

async function createToken(userId, tokenHash, expiresAt) {
  const r = await db.one("INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3) RETURNING id", [userId, tokenHash, expiresAt]);
  return r.id;
}
const findByHash = (tokenHash) => db.one("SELECT * FROM refresh_tokens WHERE token_hash = $1", [tokenHash]);
const markUsed = (id) => db.query("UPDATE refresh_tokens SET used_at = now() WHERE id = $1", [id]);
const revoke = (id) => db.query("UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1", [id]);

async function revokeAllForUser(userId, exceptId = null) {
  if (exceptId === null) {
    await db.query("UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [userId]);
  } else {
    await db.query("UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL", [userId, exceptId]);
  }
}
const cleanupExpired = () => db.query("DELETE FROM refresh_tokens WHERE expires_at < now()");

module.exports = { createToken, findByHash, markUsed, revoke, revokeAllForUser, cleanupExpired };
