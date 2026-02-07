// database/db.js
const mysql = require("mysql2/promise");

let pool;

const dbConfig = {
  host: "localhost",
  user: "root",
  password: "",
  database: "safeguard",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4",
};

async function initDatabase() {
  try {
    console.log("📦 Connecting to MySQL...");

    const tempConnection = await mysql.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password,
    });

    await tempConnection.query(
      `CREATE DATABASE IF NOT EXISTS ${dbConfig.database}`,
    );
    console.log(`✅ Database '${dbConfig.database}' ready`);
    await tempConnection.end();

    pool = mysql.createPool(dbConfig);

    console.log("✅ MySQL connected");

    await createTables();

    return pool;
  } catch (error) {
    console.error("❌ MySQL connection error:", error);
    throw error;
  }
}

async function createTables() {
  console.log("📋 Creating tables...");

  const connection = await pool.getConnection();

  try {
    // Existing tables...
    await connection.query(`
      CREATE TABLE IF NOT EXISTS parents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        family_code VARCHAR(50) UNIQUE NOT NULL,
        phone_number VARCHAR(20),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_family_code (family_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table parents created");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS children (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        age INT,
        device_id VARCHAR(255) UNIQUE NOT NULL,
        device_info TEXT,
        parent_id INT NOT NULL,
        family_code VARCHAR(50) NOT NULL,
        status VARCHAR(20) DEFAULT 'active',
        connected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
        INDEX idx_parent_id (parent_id),
        INDEX idx_family_code (family_code),
        INDEX idx_device_id (device_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table children created");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS incidents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        child_id INT NOT NULL,
        child_name VARCHAR(100) NOT NULL,
        parent_id INT NOT NULL,
        family_code VARCHAR(50) NOT NULL,
        message TEXT NOT NULL,
        sender VARCHAR(255),
        source VARCHAR(100),
        severity VARCHAR(20) DEFAULT 'MEDIUM',
        confidence DECIMAL(3,2) DEFAULT 0.5,
        status VARCHAR(20) DEFAULT 'new',
        detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reviewed_at TIMESTAMP NULL,
        FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
        INDEX idx_child_id (child_id),
        INDEX idx_parent_id (parent_id),
        INDEX idx_status (status),
        INDEX idx_detected_at (detected_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table incidents created");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id VARCHAR(255) PRIMARY KEY,
        parent_id INT,
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        analyzed BOOLEAN DEFAULT FALSE,
        analysis_id VARCHAR(255),
        analyzed_at TIMESTAMP NULL,
        FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
        INDEX idx_parent_id (parent_id),
        INDEX idx_status (status),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table conversations created");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR(255) PRIMARY KEY,
        conversation_id VARCHAR(255) NOT NULL,
        role ENUM('user', 'assistant') NOT NULL,
        content TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        type VARCHAR(20) DEFAULT 'text',
        question_id VARCHAR(100),
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
        INDEX idx_conversation_id (conversation_id),
        INDEX idx_timestamp (timestamp)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table chat_messages created");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS analysis_reports (
        id VARCHAR(255) PRIMARY KEY,
        parent_id INT NOT NULL,
        conversation_id VARCHAR(255) NOT NULL,
        has_hate_speech BOOLEAN DEFAULT FALSE,
        has_bullying BOOLEAN DEFAULT FALSE,
        severity VARCHAR(20) DEFAULT 'low',
        child_mood VARCHAR(50) DEFAULT 'neutral',
        social_confidence VARCHAR(20) DEFAULT 'medium',
        parent_advice TEXT,
        risk_score INT DEFAULT 0,
        priority VARCHAR(20) DEFAULT 'low',
        confidence_score DECIMAL(3,2) DEFAULT 0.7,
        detected_issues JSON,
        risk_factors JSON,
        protective_factors JSON,
        detailed_analysis JSON,
        next_steps JSON,
        follow_up_timeline VARCHAR(50),
        analyzed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        conversation_summary TEXT,
        FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
        INDEX idx_parent_id (parent_id),
        INDEX idx_severity (severity),
        INDEX idx_analyzed_at (analyzed_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("  ✅ Table analysis_reports created");

    await connection.query(`
  CREATE TABLE IF NOT EXISTS voice_monitoring_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    child_id INT NOT NULL,
    parent_id INT NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    stopped_at TIMESTAMP NULL,
    segments_processed INT DEFAULT 0,
    detections_count INT DEFAULT 0,
    FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
    INDEX idx_child_id (child_id),
    INDEX idx_parent_id (parent_id),
    INDEX idx_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`);
    console.log("  ✅ Table voice_monitoring_sessions created");

    // Update incidents table to add metadata column if not exists
    await connection.query(`
  ALTER TABLE incidents 
  ADD COLUMN IF NOT EXISTS metadata JSON NULL AFTER detected_at
`);
    console.log("  ✅ Table incidents updated");

    console.log("✅ All tables ready");
  } catch (error) {
    console.error("❌ Error creating tables:", error);
    throw error;
  } finally {
    connection.release();
  }
}

function getDb() {
  if (!pool) {
    throw new Error("Database not initialized. Call initDatabase() first.");
  }
  return pool;
}

async function query(sql, params = []) {
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.query(sql, params);
    return rows;
  } finally {
    connection.release();
  }
}

async function executeQuery(sql, params = []) {
  return await query(sql, params);
}

function saveDatabase() {
  // MySQL saves automatically
}

process.on("SIGINT", async () => {
  console.log("\n🛑 Shutting down gracefully...");
  if (pool) {
    await pool.end();
    console.log("💾 MySQL connection closed");
  }
  process.exit(0);
});

process.on("SIGTERM", async () => {
  if (pool) {
    await pool.end();
  }
  process.exit(0);
});

module.exports = {
  initDatabase,
  saveDatabase,
  getDb,
  query,
  executeQuery,
};
