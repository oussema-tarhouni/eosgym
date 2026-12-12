const express = require("express");
const router = express.Router();
const c = require("../controllers/training");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);
router.get("/exercises", c.exercises);
router.get("/programs", c.programs);
router.get("/plan", c.getPlan);
router.put("/plan", c.savePlan);
router.delete("/plan", c.deletePlan);

module.exports = router;
