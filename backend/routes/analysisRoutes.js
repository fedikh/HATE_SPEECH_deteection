// routes/analysisRoutes.js
const express = require("express");
const router = express.Router();
const {
  getAnalysisReports,
  getAnalysisReport,
  getDashboardStats,
  getRiskTrends,
  deleteAnalysisReport,
} = require("../controllers/analysisController");

// Analysis endpoints (no authentication required for simplicity)
router.get("/reports/:parentId", getAnalysisReports);
router.get("/report/:reportId", getAnalysisReport);
router.get("/dashboard/:parentId", getDashboardStats);
router.get("/trends/:parentId", getRiskTrends);
router.delete("/report/:reportId", deleteAnalysisReport);

module.exports = router;
