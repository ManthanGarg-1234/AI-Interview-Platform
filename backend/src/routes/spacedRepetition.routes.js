const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const {
  getReviewQueue,
  recordInterviewReview,
} = require("../controllers/spacedRepetition.controller");

router.get("/", protect, getReviewQueue);
router.post("/complete", protect, recordInterviewReview);

module.exports = router;

