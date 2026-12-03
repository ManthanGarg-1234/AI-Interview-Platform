const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const {
  getPrompt,
  submitResponse,
} = require("../controllers/communicationRound.controller");

router.post("/prompt", protect, getPrompt);
router.post("/submit", protect, submitResponse);

module.exports = router;

