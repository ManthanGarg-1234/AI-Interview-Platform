const express = require("express");
const router = express.Router();
const { protect: authMiddleware, restrictTo } = require("../middleware/auth.middleware");
const { getMyGamification, fetchLeaderboard } = require("../controllers/gamification.controller");

router.use(authMiddleware, restrictTo("candidate"));
router.get("/me", getMyGamification);
router.get("/leaderboard", fetchLeaderboard);

module.exports = router;
