// ============================================
// 数据库层：MySQL（使用 mysql2 连接库，跨平台，可用于 Railway 等云端部署）
//
// 配置通过环境变量读取，本地默认值与开发环境一致：
//   DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_DATABASE
// Railway 的 MySQL 插件会自动注入 MYSQLHOST / MYSQLPORT / MYSQLUSER /
// MYSQLPASSWORD / MYSQLDATABASE，这里做了兼容（没有 DB_* 时自动读 MYSQL*）。
// ============================================

const mysql = require("mysql2/promise");
const crypto = require("crypto");

function env(name, fallback) {
  const v = process.env[name];
  return v && v.trim() !== "" ? v : fallback;
}

const DB_CONFIG = {
  host: env("DB_HOST", env("MYSQLHOST", "127.0.0.1")),
  port: Number(env("DB_PORT", env("MYSQLPORT", "3306"))),
  user: env("DB_USER", env("MYSQLUSER", "root")),
  password: env("DB_PASSWORD", env("MYSQLPASSWORD", "123456")),
  database: env("DB_DATABASE", env("MYSQLDATABASE", "login_system")),
  connectionLimit: 10,
  charset: "utf8mb4",
};

let pool = null;

function getPool() {
  if (!pool) pool = mysql.createPool(DB_CONFIG);
  return pool;
}

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(salt + password).digest("hex");
}

// 返回连接目标（不含密码），用于启动时打印排查
function info() {
  return {
    host: DB_CONFIG.host,
    port: DB_CONFIG.port,
    user: DB_CONFIG.user,
    database: DB_CONFIG.database,
  };
}

// 建库 + 建表（幂等，可重复执行）
async function init() {
  const conn = await mysql.createConnection({
    host: DB_CONFIG.host,
    port: DB_CONFIG.port,
    user: DB_CONFIG.user,
    password: DB_CONFIG.password,
    charset: "utf8mb4",
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await conn.end();
  }
  await getPool().query(
    `CREATE TABLE IF NOT EXISTS accounts (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      username VARCHAR(64) NOT NULL UNIQUE,
      salt VARCHAR(32) NOT NULL,
      password_hash VARCHAR(64) NOT NULL,
      role ENUM('admin','user') NOT NULL DEFAULT 'user',
      status ENUM('active','disabled') NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

async function ensureAdmin(username, password) {
  const [rows] = await getPool().query("SELECT COUNT(*) AS c FROM accounts WHERE username = ?", [username]);
  if (rows[0].c > 0) return;
  const salt = crypto.randomBytes(8).toString("hex");
  await getPool().query(
    "INSERT INTO accounts (id, username, salt, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, 'admin', 'active', NOW())",
    [crypto.randomUUID(), username, salt, hashPassword(password, salt)]
  );
}

const SELECT_ACCOUNT = `SELECT id, username, salt, password_hash, role, status, UNIX_TIMESTAMP(created_at) AS created_ts FROM accounts`;

function rowToAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    salt: row.salt,
    passwordHash: row.password_hash,
    role: row.role,
    status: row.status,
    createdAt: new Date(Number(row.created_ts) * 1000).toISOString(),
  };
}

async function findAccount(username) {
  const [rows] = await getPool().query(`${SELECT_ACCOUNT} WHERE username = ? LIMIT 1`, [username]);
  return rowToAccount(rows[0]);
}

async function findAccountById(id) {
  const [rows] = await getPool().query(`${SELECT_ACCOUNT} WHERE id = ? LIMIT 1`, [id]);
  return rowToAccount(rows[0]);
}

async function listAccounts() {
  const [rows] = await getPool().query(
    `SELECT id, username, role, status, UNIX_TIMESTAMP(created_at) AS created_ts FROM accounts ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    role: r.role,
    status: r.status,
    createdAt: new Date(Number(r.created_ts) * 1000).toISOString(),
  }));
}

async function createAccount({ username, salt, passwordHash, role = "user", status = "active" }) {
  const id = crypto.randomUUID();
  await getPool().query(
    "INSERT INTO accounts (id, username, salt, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())",
    [id, username, salt, passwordHash, role, status]
  );
  return findAccountById(id);
}

async function updateStatus(id, status) {
  await getPool().query("UPDATE accounts SET status = ? WHERE id = ?", [status, id]);
  return findAccountById(id);
}

async function updatePassword(id, salt, passwordHash) {
  await getPool().query("UPDATE accounts SET salt = ?, password_hash = ? WHERE id = ?", [salt, passwordHash, id]);
  return findAccountById(id);
}

async function deleteAccount(id) {
  await getPool().query("DELETE FROM accounts WHERE id = ?", [id]);
}

module.exports = {
  init,
  ensureAdmin,
  info,
  findAccount,
  findAccountById,
  listAccounts,
  createAccount,
  updateStatus,
  updatePassword,
  deleteAccount,
  hashPassword,
};
