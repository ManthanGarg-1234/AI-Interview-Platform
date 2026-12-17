const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth.middleware");
const {
  getPrompt,
  submitResponse,
  getHistory,
} = require("../controllers/communicationRound.controller");

router.use(protect, restrictTo("candidate"));

router.post("/prompt", getPrompt);
router.post("/submit", submitResponse);
router.get("/history", getHistory);

module.exports = router;

