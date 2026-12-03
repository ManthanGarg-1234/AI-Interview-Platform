const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const {
  createShareLink,
  revokeShareLink,
  getPublicReportByToken,
} = require("../controllers/shareReport.controller");

// Public read-only endpoint for shared report cards
router.get("/public/:token", getPublicReportByToken);

// Authenticated owner endpoints to generate or revoke a share link
router.post("/sessions/:id/share", protect, createShareLink);
router.delete("/sessions/:id/share", protect, revokeShareLink);

module.exports = router;

