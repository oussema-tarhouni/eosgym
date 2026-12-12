const db = require("../config/database");

async function createToken(userId, type, tokenHash, expiresAt) {
  const r = await db.one("INSERT INTO tokens (user_id, type, token_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id", [userId, type, tokenHash, expiresAt]);
  return r.id;
}
const findValidToken = (tokenHash, type) =>
  db.one("SELECT * FROM tokens WHERE token_hash = $1 AND type = $2 AND expires_at > now() AND used_at IS NULL", [tokenHash, type]);
const markUsed = (id) => db.query("UPDATE tokens SET used_at = now() WHERE id = $1", [id]);

module.exports = { createToken, findValidToken, markUsed };
