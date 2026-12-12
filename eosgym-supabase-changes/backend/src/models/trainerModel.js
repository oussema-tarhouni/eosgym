const db = require("../config/database");

const getAll = () => db.rows("SELECT * FROM trainers ORDER BY name");
const findById = (id) => db.one("SELECT * FROM trainers WHERE id = $1", [id]);

module.exports = { getAll, findById };
