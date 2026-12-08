const express = require("express");
const router = express.Router();
const c = require("../controllers/diet");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);
router.get("/me", c.me);
router.put("/me", c.saveMe);
router.get("/plan", c.plan);
router.post("/meals/check", c.checkMeal);
router.get("/progress", c.progress);
router.post("/weight", c.logWeight);

module.exports = router;
