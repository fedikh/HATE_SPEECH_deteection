// controllers/notificationController.js
const { query } = require("../database/db");

// Get all notifications for a parent
async function getParentNotifications(req, res) {
  try {
    const { parentId } = req.params;
    const { limit = 50, offset = 0, unreadOnly = false } = req.query;

    let sql = `SELECT * FROM notifications WHERE parent_id = ?`;
    const params = [parentId];

    if (unreadOnly === "true") {
      sql += ` AND is_read = FALSE`;
    }

    sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const notifications = await query(sql, params);

    const [count] = await query(
      `SELECT COUNT(*) as total FROM notifications WHERE parent_id = ?${unreadOnly === "true" ? " AND is_read = FALSE" : ""}`,
      [parentId],
    );

    res.json({
      success: true,
      total: count.total,
      notifications,
    });
  } catch (error) {
    console.error("Error getting notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get notifications",
      error: error.message,
    });
  }
}

// Mark notification as read
async function markAsRead(req, res) {
  try {
    const { notificationId } = req.params;

    await query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ?`,
      [notificationId],
    );

    res.json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
      error: error.message,
    });
  }
}

// Mark all as read
async function markAllAsRead(req, res) {
  try {
    const { parentId } = req.params;

    await query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE parent_id = ? AND is_read = FALSE`,
      [parentId],
    );

    res.json({
      success: true,
      message: "All notifications marked as read",
    });
  } catch (error) {
    console.error("Error marking all as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark all as read",
      error: error.message,
    });
  }
}

// Delete notification
async function deleteNotification(req, res) {
  try {
    const { notificationId } = req.params;

    await query(`DELETE FROM notifications WHERE id = ?`, [notificationId]);

    res.json({
      success: true,
      message: "Notification deleted",
    });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete notification",
      error: error.message,
    });
  }
}

// Get unread count
async function getUnreadCount(req, res) {
  try {
    const { parentId } = req.params;

    const [result] = await query(
      `SELECT COUNT(*) as unreadCount FROM notifications WHERE parent_id = ? AND is_read = FALSE`,
      [parentId],
    );

    res.json({
      success: true,
      unreadCount: result.unreadCount,
    });
  } catch (error) {
    console.error("Error getting unread count:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get unread count",
      error: error.message,
    });
  }
}

module.exports = {
  getParentNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUnreadCount,
};
