const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth.middleware");
const {
  negotiateTurn,
  completeNegotiation,
} = require("../controllers/salaryNegotiation.controller");

router.use(protect, restrictTo("candidate"));
router.post("/turn", negotiateTurn);
router.post("/evaluate", completeNegotiation);

module.exports = router;

