// controllers/voiceDetectionController.js
const { query } = require("../database/db");
const axios = require("axios");

// FastAPI server URL
const FASTAPI_URL = process.env.FASTAPI_URL || "http://localhost:8001";

// Start monitoring
exports.startMonitoring = async (req, res) => {
  try {
    const { child_id, child_name, parent_id, segment_duration } = req.body;

    if (!child_id || !child_name || !parent_id) {
      return res.status(400).json({
        success: false,
        message: "child_id, child_name, and parent_id are required",
      });
    }

    // Webhook URL for FastAPI to send results
    const webhookUrl = `${req.protocol}://${req.get("host")}/api/voice-detection/webhook`;

    // Call FastAPI to start monitoring
    const response = await axios.post(`${FASTAPI_URL}/api/monitoring/start`, {
      child_id,
      child_name,
      parent_id,
      segment_duration: segment_duration || 60,
      webhook_url: webhookUrl,
    });

    // Save monitoring session to database
    await query(
      `INSERT INTO voice_monitoring_sessions 
       (child_id, parent_id, status, started_at) 
       VALUES (?, ?, 'active', NOW())`,
      [child_id, parent_id],
    );

    res.json({
      success: true,
      message: `Voice monitoring started for ${child_name}`,
      data: response.data,
    });
  } catch (error) {
    console.error("Error starting monitoring:", error);
    res.status(500).json({
      success: false,
      message: error.response?.data?.detail || "Failed to start monitoring",
    });
  }
};

// Stop monitoring
exports.stopMonitoring = async (req, res) => {
  try {
    const { childId } = req.params;

    // Call FastAPI to stop monitoring
    const response = await axios.post(
      `${FASTAPI_URL}/api/monitoring/stop/${childId}`,
    );

    // Update database
    await query(
      `UPDATE voice_monitoring_sessions 
       SET status = 'stopped', stopped_at = NOW() 
       WHERE child_id = ? AND status = 'active'`,
      [childId],
    );

    res.json({
      success: true,
      message: "Voice monitoring stopped",
      data: response.data,
    });
  } catch (error) {
    console.error("Error stopping monitoring:", error);
    res.status(500).json({
      success: false,
      message: error.response?.data?.detail || "Failed to stop monitoring",
    });
  }
};

// Get monitoring status
exports.getStatus = async (req, res) => {
  try {
    const { childId } = req.params;

    // Call FastAPI for real-time status
    const response = await axios.get(
      `${FASTAPI_URL}/api/monitoring/status/${childId}`,
    );

    // Get database info
    const [dbStatus] = await query(
      `SELECT * FROM voice_monitoring_sessions 
       WHERE child_id = ? AND status = 'active' 
       ORDER BY started_at DESC LIMIT 1`,
      [childId],
    );

    res.json({
      success: true,
      data: {
        ...response.data,
        session: dbStatus || null,
      },
    });
  } catch (error) {
    console.error("Error getting status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get monitoring status",
    });
  }
};

// Receive detection from FastAPI webhook
exports.receiveDetection = async (req, res) => {
  try {
    const {
      child_id,
      child_name,
      parent_id,
      transcription,
      detection,
      guidance,
      audio_file,
      detected_at,
      source,
    } = req.body;

    console.log(`🚨 Received hate speech detection for child ${child_id}`);

    // Save to incidents table
    const result = await query(
      `INSERT INTO incidents 
       (child_id, child_name, parent_id, message, sender, source, 
        severity, confidence, status, detected_at, metadata) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`,
      [
        child_id,
        child_name,
        parent_id,
        transcription.text,
        "Voice Recording",
        source || "voice_monitoring",
        detection.severity,
        detection.confidence,
        detected_at,
        JSON.stringify({
          language: transcription.language,
          categories: detection.categories,
          primary_label: detection.primary_label,
          audio_file: audio_file,
          guidance: guidance,
        }),
      ],
    );

    // TODO: Send push notification to parent's device
    // await sendPushNotification(parent_id, {
    //   title: "🚨 Hate Speech Detected",
    //   body: `Detected in ${child_name}'s voice recording`,
    //   data: { incident_id: result.insertId }
    // });

    res.json({
      success: true,
      message: "Detection recorded",
      incident_id: result.insertId,
    });
  } catch (error) {
    console.error("Error receiving detection:", error);
    res.status(500).json({
      success: false,
      message: "Failed to record detection",
    });
  }
};

// Get voice detection history
exports.getHistory = async (req, res) => {
  try {
    const { childId } = req.params;

    const incidents = await query(
      `SELECT * FROM incidents 
       WHERE child_id = ? AND source = 'voice_monitoring' 
       ORDER BY detected_at DESC 
       LIMIT 50`,
      [childId],
    );

    res.json({
      success: true,
      data: incidents,
    });
  } catch (error) {
    console.error("Error getting history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get detection history",
    });
  }
};

// Get all detections for a parent
exports.getParentDetections = async (req, res) => {
  try {
    const { parentId } = req.params;

    const incidents = await query(
      `SELECT * FROM incidents 
       WHERE parent_id = ? AND source = 'voice_monitoring' 
       ORDER BY detected_at DESC 
       LIMIT 100`,
      [parentId],
    );

    res.json({
      success: true,
      data: incidents,
    });
  } catch (error) {
    console.error("Error getting parent detections:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get detections",
    });
  }
};
