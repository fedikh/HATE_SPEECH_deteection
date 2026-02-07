// controllers/analysisController.js
const { executeQuery } = require("../database/db");

exports.getAnalysisReports = async (req, res) => {
  try {
    const { parentId } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    // Verify parent exists
    const parentQuery = "SELECT id FROM parents WHERE id = ?";
    const parent = await executeQuery(parentQuery, [parentId]);

    if (parent.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Parent not found",
      });
    }

    // Get reports with pagination
    const query = `
      SELECT 
        ar.*,
        c.message_count,
        c.created_at as conversation_created,
        CONCAT(p.name, ' ', p.last_name) as parent_name
      FROM analysis_reports ar
      LEFT JOIN (
        SELECT conversation_id, COUNT(*) as message_count, MIN(timestamp) as created_at
        FROM chat_messages 
        GROUP BY conversation_id
      ) c ON ar.conversation_id = c.conversation_id
      LEFT JOIN parents p ON ar.parent_id = p.id
      WHERE ar.parent_id = ?
      ORDER BY ar.analyzed_at DESC
      LIMIT ? OFFSET ?
    `;

    const reports = await executeQuery(query, [
      parentId,
      parseInt(limit),
      parseInt(offset),
    ]);

    // Parse JSON fields
    reports.forEach((report) => {
      const jsonFields = ["detected_issues", "detailed_analysis", "next_steps"];

      jsonFields.forEach((field) => {
        if (report[field]) {
          try {
            report[field] = JSON.parse(report[field]);
          } catch (e) {
            report[field] = field === "detailed_analysis" ? {} : [];
          }
        } else {
          report[field] = field === "detailed_analysis" ? {} : [];
        }
      });

      // Check if has_bullying column exists, otherwise default to false
      if (report.has_bullying === undefined) {
        report.has_bullying = false;
      }

      // Format dates
      if (report.analyzed_at) {
        report.analyzed_at_formatted = new Date(
          report.analyzed_at,
        ).toLocaleDateString();
      }
      if (report.conversation_created) {
        report.conversation_created_formatted = new Date(
          report.conversation_created,
        ).toLocaleDateString();
      }

      // Add default values for missing fields
      report.child_mood = report.child_mood || "neutral";
      report.severity = report.severity || "low";
      report.risk_score = report.risk_score || 0;
      report.priority = report.priority || "low";
      report.confidence_score = report.confidence_score || 0.7;
      report.follow_up_timeline = report.follow_up_timeline || "2 weeks";
    });

    // Get total count for pagination
    const countQuery =
      "SELECT COUNT(*) as total FROM analysis_reports WHERE parent_id = ?";
    const countResult = await executeQuery(countQuery, [parentId]);
    const total = countResult[0]?.total || 0;

    res.json({
      success: true,
      data: {
        reports,
        pagination: {
          total,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + reports.length < total,
        },
      },
    });
  } catch (error) {
    console.error("Get reports error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get analysis reports",
    });
  }
};

exports.getAnalysisReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    const query = `
      SELECT 
        ar.*,
        p.name as parent_name,
        p.last_name as parent_last_name,
        p.email as parent_email,
        COUNT(cm.id) as message_count
      FROM analysis_reports ar
      LEFT JOIN parents p ON ar.parent_id = p.id
      LEFT JOIN chat_messages cm ON ar.conversation_id = cm.conversation_id
      WHERE ar.id = ?
      GROUP BY ar.id
    `;

    const report = await executeQuery(query, [reportId]);

    if (report.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Analysis report not found",
      });
    }

    const fullReport = report[0];

    // Parse JSON fields
    const jsonFields = ["detected_issues", "detailed_analysis", "next_steps"];

    jsonFields.forEach((field) => {
      if (fullReport[field]) {
        try {
          fullReport[field] = JSON.parse(fullReport[field]);
        } catch (e) {
          fullReport[field] = field === "detailed_analysis" ? {} : [];
        }
      } else {
        fullReport[field] = field === "detailed_analysis" ? {} : [];
      }
    });

    // Set defaults for missing fields
    if (!fullReport.has_bullying) fullReport.has_bullying = false;
    if (!fullReport.child_mood) fullReport.child_mood = "neutral";
    if (!fullReport.severity) fullReport.severity = "low";
    if (!fullReport.risk_score) fullReport.risk_score = 0;
    if (!fullReport.priority) fullReport.priority = "low";
    if (!fullReport.confidence_score) fullReport.confidence_score = 0.7;
    if (!fullReport.follow_up_timeline)
      fullReport.follow_up_timeline = "2 weeks";

    // Get related conversation messages
    if (fullReport.conversation_id) {
      const convQuery = `
        SELECT * FROM chat_messages 
        WHERE conversation_id = ?
        ORDER BY timestamp ASC
      `;

      const messages = await executeQuery(convQuery, [
        fullReport.conversation_id,
      ]);
      fullReport.conversation = messages;

      // Format timestamps
      fullReport.conversation.forEach((msg) => {
        msg.timestamp_formatted = new Date(msg.timestamp).toLocaleString();
      });
    }

    // Format dates
    if (fullReport.analyzed_at) {
      fullReport.analyzed_at_formatted = new Date(
        fullReport.analyzed_at,
      ).toLocaleString();
    }
    if (fullReport.created_at) {
      fullReport.created_at_formatted = new Date(
        fullReport.created_at,
      ).toLocaleDateString();
    }

    // Add severity color
    const severityColors = {
      low: "green",
      medium: "orange",
      high: "red",
    };
    fullReport.severity_color = severityColors[fullReport.severity] || "gray";

    // Add priority icon
    const priorityIcons = {
      low: "📊",
      medium: "⚠️",
      high: "🚨",
    };
    fullReport.priority_icon = priorityIcons[fullReport.priority] || "📋";

    res.json({
      success: true,
      data: fullReport,
    });
  } catch (error) {
    console.error("Get report error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get analysis report",
    });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const { parentId } = req.params;

    // Basic stats
    const statsQuery = `
      SELECT 
        COUNT(*) as total_reports,
        SUM(CASE WHEN has_hate_speech = 1 THEN 1 ELSE 0 END) as hate_speech_cases,
        AVG(risk_score) as average_risk_score,
        MAX(analyzed_at) as last_analysis,
        MIN(analyzed_at) as first_analysis
      FROM analysis_reports 
      WHERE parent_id = ?
    `;

    // Severity distribution
    const severityQuery = `
      SELECT 
        severity,
        COUNT(*) as count,
        ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM analysis_reports WHERE parent_id = ?), 1) as percentage
      FROM analysis_reports 
      WHERE parent_id = ?
      GROUP BY severity
      ORDER BY FIELD(severity, 'high', 'medium', 'low')
    `;

    // Mood distribution
    const moodQuery = `
      SELECT 
        child_mood,
        COUNT(*) as count
      FROM analysis_reports 
      WHERE parent_id = ?
      GROUP BY child_mood
      ORDER BY count DESC
      LIMIT 5
    `;

    // Recent activity
    const activityQuery = `
      SELECT 
        DATE(analyzed_at) as date,
        COUNT(*) as report_count,
        AVG(risk_score) as avg_risk
      FROM analysis_reports 
      WHERE parent_id = ? 
        AND analyzed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY DATE(analyzed_at)
      ORDER BY date DESC
    `;

    const [stats, severity, moods, activity] = await Promise.all([
      executeQuery(statsQuery, [parentId]),
      executeQuery(severityQuery, [parentId, parentId]),
      executeQuery(moodQuery, [parentId]),
      executeQuery(activityQuery, [parentId]),
    ]);

    // Format stats
    const formattedStats = {
      overview: {
        totalReports: stats[0]?.total_reports || 0,
        hateSpeechCases: stats[0]?.hate_speech_cases || 0,
        averageRiskScore: Math.round(stats[0]?.average_risk_score || 0),
        lastAnalysis: stats[0]?.last_analysis
          ? new Date(stats[0].last_analysis).toLocaleDateString()
          : "Never",
        firstAnalysis: stats[0]?.first_analysis
          ? new Date(stats[0].first_analysis).toLocaleDateString()
          : "Never",
        daysSinceFirst: stats[0]?.first_analysis
          ? Math.floor(
              (new Date() - new Date(stats[0].first_analysis)) /
                (1000 * 60 * 60 * 24),
            )
          : 0,
      },
      severityDistribution: severity.map((s) => ({
        ...s,
        color:
          s.severity === "high"
            ? "#ef4444"
            : s.severity === "medium"
              ? "#f97316"
              : "#22c55e",
      })),
      moodDistribution: moods,
      recentActivity: activity.map((a) => ({
        ...a,
        date_formatted: new Date(a.date).toLocaleDateString(),
      })),
      riskTrend: await getRiskTrend(parentId),
    };

    res.json({
      success: true,
      data: formattedStats,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get dashboard statistics",
    });
  }
};

exports.getRiskTrends = async (req, res) => {
  try {
    const { parentId } = req.params;
    const { days = 30, interval = "day" } = req.query;

    let dateFormat, groupBy;

    switch (interval) {
      case "week":
        dateFormat = "DATE_FORMAT(analyzed_at, '%Y-%U')";
        groupBy = "YEARWEEK(analyzed_at)";
        break;
      case "month":
        dateFormat = "DATE_FORMAT(analyzed_at, '%Y-%m')";
        groupBy = "YEAR(analyzed_at), MONTH(analyzed_at)";
        break;
      case "day":
      default:
        dateFormat = "DATE(analyzed_at)";
        groupBy = "DATE(analyzed_at)";
    }

    const query = `
      SELECT 
        ${dateFormat} as period,
        COUNT(*) as report_count,
        AVG(risk_score) as avg_risk,
        MIN(risk_score) as min_risk,
        MAX(risk_score) as max_risk,
        SUM(CASE WHEN has_hate_speech = 1 THEN 1 ELSE 0 END) as hate_speech_cases
      FROM analysis_reports 
      WHERE parent_id = ? 
        AND analyzed_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY ${groupBy}
      ORDER BY period ASC
    `;

    const trends = await executeQuery(query, [parentId, parseInt(days)]);

    // Format period for display
    trends.forEach((trend) => {
      if (interval === "month") {
        const [year, month] = trend.period.split("-");
        trend.period_formatted = new Date(year, month - 1).toLocaleDateString(
          "en-US",
          { month: "short", year: "numeric" },
        );
      } else if (interval === "week") {
        const [year, week] = trend.period.split("-");
        trend.period_formatted = `Week ${week}, ${year}`;
      } else {
        trend.period_formatted = new Date(trend.period).toLocaleDateString();
      }
    });

    res.json({
      success: true,
      data: {
        trends,
        interval,
        days: parseInt(days),
      },
    });
  } catch (error) {
    console.error("Risk trends error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get risk trends",
    });
  }
};

exports.deleteAnalysisReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    // Check if report exists
    const checkQuery = "SELECT id FROM analysis_reports WHERE id = ?";
    const report = await executeQuery(checkQuery, [reportId]);

    if (report.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Analysis report not found",
      });
    }

    // Delete report
    const deleteQuery = "DELETE FROM analysis_reports WHERE id = ?";
    await executeQuery(deleteQuery, [reportId]);

    res.json({
      success: true,
      message: "Analysis report deleted successfully",
    });
  } catch (error) {
    console.error("Delete report error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete analysis report",
    });
  }
};

async function getRiskTrend(parentId) {
  try {
    const query = `
      SELECT 
        analyzed_at,
        risk_score,
        severity
      FROM analysis_reports 
      WHERE parent_id = ?
      ORDER BY analyzed_at ASC
      LIMIT 10
    `;

    const trends = await executeQuery(query, [parentId]);

    return trends.map((t) => ({
      date: new Date(t.analyzed_at).toLocaleDateString(),
      riskScore: t.risk_score,
      severity: t.severity,
    }));
  } catch (error) {
    return [];
  }
}
