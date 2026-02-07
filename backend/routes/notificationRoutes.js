// routes/notificationRoutes.js
const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notificationController");

// Get all notifications for a parent
router.get("/parent/:parentId", notificationController.getParentNotifications);

// Mark notification as read
router.put("/:notificationId/read", notificationController.markAsRead);

// Mark all as read
router.put("/parent/:parentId/read-all", notificationController.markAllAsRead);

// Delete notification
router.delete("/:notificationId", notificationController.deleteNotification);

// Get unread count
router.get(
  "/parent/:parentId/unread-count",
  notificationController.getUnreadCount,
);

module.exports = router;
