const express = require("express");
const router = express.Router();
const { protect: authMiddleware } = require("../middleware/auth.middleware");
const { getMyGamification, fetchLeaderboard } = require("../controllers/gamification.controller");

router.get("/me", authMiddleware, getMyGamification);
router.get("/leaderboard", authMiddleware, fetchLeaderboard);

module.exports = router;
