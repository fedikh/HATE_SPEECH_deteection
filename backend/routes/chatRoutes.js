// routes/chatRoutes.js
const express = require("express");
const router = express.Router();
const {
  processChatMessage,
  analyzeConversation,
} = require("../controllers/chatController");

router.post("/process", processChatMessage);
router.post("/analyze", analyzeConversation);

module.exports = router;
