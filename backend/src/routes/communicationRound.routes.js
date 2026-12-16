const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const {
  getPrompt,
  submitResponse,
  getHistory,
} = require("../controllers/communicationRound.controller");

router.post("/prompt", protect, getPrompt);
router.post("/submit", protect, submitResponse);
router.get("/history", protect, getHistory);

module.exports = router;

