// routes/voiceDetectionRoutes.js
const express = require("express");
const router = express.Router();
const voiceDetectionController = require("../controllers/voiceDetectionController");

// Start voice monitoring for a child
router.post("/start", voiceDetectionController.startMonitoring);

// Stop voice monitoring for a child
router.post("/stop/:childId", voiceDetectionController.stopMonitoring);

// Get monitoring status
router.get("/status/:childId", voiceDetectionController.getStatus);

// Webhook to receive detections from FastAPI
router.post("/webhook", voiceDetectionController.receiveDetection);

// Get voice detection history for a child
router.get("/history/:childId", voiceDetectionController.getHistory);

// Get all voice detections for a parent
router.get("/parent/:parentId", voiceDetectionController.getParentDetections);

module.exports = router;
