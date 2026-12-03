const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const {
  negotiateTurn,
  completeNegotiation,
} = require("../controllers/salaryNegotiation.controller");

router.post("/turn", protect, negotiateTurn);
router.post("/evaluate", protect, completeNegotiation);

module.exports = router;

