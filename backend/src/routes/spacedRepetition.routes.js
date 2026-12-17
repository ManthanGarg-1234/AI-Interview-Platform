const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth.middleware");
const {
  getReviewQueue,
  recordInterviewReview,
} = require("../controllers/spacedRepetition.controller");

router.use(protect, restrictTo("candidate"));
router.get("/", getReviewQueue);
router.post("/complete", recordInterviewReview);

module.exports = router;

