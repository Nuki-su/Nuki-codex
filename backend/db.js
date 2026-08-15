// ============================================
// 数据库层：MySQL（使用 mysql2 连接库，跨平台，可用于 Railway 等云端部署）
//
// 连接配置优先级：
//   1) DATABASE_URL     —— 推荐，Railway 上设置为 ${{ MySQL.MYSQL_PRIVATE_URL }}
//   2) DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_DATABASE
//   3) MYSQLHOST / MYSQLPORT / MYSQLUSER / MYSQLPASSWORD / MYSQLDATABASE
//      （Railway MySQL 插件自动注入的变量，未设置 DATABASE_URL 时的兼容项）
//
// 代码中不硬编码任何数据库凭据；缺少配置时会抛出明确错误。
// ============================================

const mysql = require("mysql2/promise");
const crypto = require("crypto");

function env(name) {
  const v = process.env[name];
  return v && v.trim() !== "" ? v : undefined;
}

// 解析 mysql://user:password@host:port/database 形式的连接串
function parseDatabaseUrl(dbUrl) {
  let u;
  try {
    u = new URL(dbUrl);
  } catch (e) {
    throw new Error("DATABASE_URL 格式不正确，应为 mysql://user:password@host:port/database");
  }
  if (u.protocol !== "mysql:") {
    throw new Error("DATABASE_URL 协议必须是 mysql://");
  }
  const database = (u.pathname || "").replace(/^\//, "");
  if (!database) {
    throw new Error("DATABASE_URL 缺少数据库名，应为 mysql://user:password@host:port/database");
  }
  return {
    uri: dbUrl,
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username || ""),
    password: decodeURIComponent(u.password || ""),
    database,
  };
}

// 解析最终连接配置（无硬编码默认凭据，缺配置直接报错）
function resolveConfig() {
  const dbUrl = env("DATABASE_URL");
  if (dbUrl) return parseDatabaseUrl(dbUrl);

  const host = env("DB_HOST") || env("MYSQLHOST");
  const port = env("DB_PORT") || env("MYSQLPORT") || "3306";
  const user = env("DB_USER") || env("MYSQLUSER");
  const password = env("DB_PASSWORD") || env("MYSQLPASSWORD");
  const database = env("DB_DATABASE") || env("MYSQLDATABASE");

  if (!host || !user || !password || !database) {
    throw new Error(
      "缺少数据库配置：请设置 DATABASE_URL（Railway 上填 ${{ MySQL.MYSQL_PRIVATE_URL }}），" +
        "或设置 DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_DATABASE。"
    );
  }
  return { uri: null, host, port: Number(port), user, password, database };
}

let pool = null;

function getPool() {
  if (!pool) {
    const c = resolveConfig();
    pool = c.uri
      ? mysql.createPool({ uri: c.uri, connectionLimit: 10, charset: "utf8mb4" })
      : mysql.createPool({
          host: c.host,
          port: c.port,
          user: c.user,
          password: c.password,
          database: c.database,
          connectionLimit: 10,
          charset: "utf8mb4",
        });
  }
  return pool;
}

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(salt + password).digest("hex");
}

// 返回连接目标（不含密码），用于启动时打印排查
function info() {
  const c = resolveConfig();
  return { host: c.host, port: c.port, user: c.user, database: c.database, viaUrl: !!c.uri };
}

// 建库 + 建表（幂等，不会删除或覆盖已有数据）
async function init() {
  const c = resolveConfig();
  const conn = await mysql.createConnection({
    host: c.host,
    port: c.port,
    user: c.user,
    password: c.password,
    charset: "utf8mb4",
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${c.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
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
