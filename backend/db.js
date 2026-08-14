// ============================================
// 数据库层：MySQL（通过本机 mysql.exe 客户端执行 SQL，零依赖）
// 数据库：login_system    表：accounts
// 可用环境变量覆盖：MYSQL_BIN / MYSQL_HOST / MYSQL_PORT /
//                   MYSQL_USER / MYSQL_PASSWORD / MYSQL_DB
// ============================================

const { execFileSync } = require("child_process");
const crypto = require("crypto");

const MYSQL_BIN = process.env.MYSQL_BIN || "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe";
const MYSQL_HOST = process.env.MYSQL_HOST || "127.0.0.1";
const MYSQL_PORT = process.env.MYSQL_PORT || "3306";
const MYSQL_USER = process.env.MYSQL_USER || "root";
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || "123456";
const MYSQL_DB = process.env.MYSQL_DB || "login_system";

function run(sql, withDb = true) {
  const args = [
    `--host=${MYSQL_HOST}`,
    `--port=${MYSQL_PORT}`,
    `--user=${MYSQL_USER}`,
    "--default-character-set=utf8mb4",
    "--batch",
    "--raw",
    "--skip-column-names",
  ];
  if (withDb) args.push(`--database=${MYSQL_DB}`);
  args.push("-e", sql);

  const env = { ...process.env, MYSQL_PWD: MYSQL_PASSWORD };
  try {
    return execFileSync(MYSQL_BIN, args, { encoding: "utf8", env });
  } catch (e) {
    const detail = (e.stderr || e.message || "").toString().split("\n")[0];
    throw new Error("MySQL 执行失败：" + detail);
  }
}

function esc(v) {
  return (
    "'" +
    String(v)
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/\0/g, "\\0")
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r") +
    "'"
  );
}

function rowsOf(sql) {
  const out = run(sql).trim();
  if (!out) return [];
  return out.split("\n").map((line) => line.split("\t"));
}

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(salt + password).digest("hex");
}

// ============ 初始化 ============
function init() {
  run("CREATE DATABASE IF NOT EXISTS `" + MYSQL_DB + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", false);
  run(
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

function ensureAdmin(username, password) {
  const rows = rowsOf(`SELECT COUNT(*) FROM accounts WHERE username=${esc(username)}`);
  if (Number(rows[0][0]) > 0) return;
  const salt = crypto.randomBytes(8).toString("hex");
  run(
    `INSERT INTO accounts (id, username, salt, password_hash, role, status, created_at)
     VALUES (${esc(crypto.randomUUID())}, ${esc(username)}, ${esc(salt)},
             ${esc(hashPassword(password, salt))}, 'admin', 'active', NOW())`
  );
}

// ============ 查询 ============
function rowToAccount(row) {
  if (!row) return null;
  return {
    id: row[0],
    username: row[1],
    salt: row[2],
    passwordHash: row[3],
    role: row[4],
    status: row[5],
    createdAt: new Date(Number(row[6]) * 1000).toISOString(),
  };
}

const SELECT_ACCOUNT = `SELECT id, username, salt, password_hash, role, status,
  UNIX_TIMESTAMP(created_at) FROM accounts`;

function findAccount(username) {
  const rows = rowsOf(`${SELECT_ACCOUNT} WHERE username=${esc(username)} LIMIT 1`);
  return rowToAccount(rows[0]);
}

function findAccountById(id) {
  const rows = rowsOf(`${SELECT_ACCOUNT} WHERE id=${esc(id)} LIMIT 1`);
  return rowToAccount(rows[0]);
}

function listAccounts() {
  const rows = rowsOf(
    `SELECT id, username, role, status, UNIX_TIMESTAMP(created_at)
     FROM accounts ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    id: r[0],
    username: r[1],
    role: r[2],
    status: r[3],
    createdAt: new Date(Number(r[4]) * 1000).toISOString(),
  }));
}

// ============ 写入 ============
function createAccount({ username, salt, passwordHash, role = "user", status = "active" }) {
  const id = crypto.randomUUID();
  run(
    `INSERT INTO accounts (id, username, salt, password_hash, role, status, created_at)
     VALUES (${esc(id)}, ${esc(username)}, ${esc(salt)}, ${esc(passwordHash)},
             ${esc(role)}, ${esc(status)}, NOW())`
  );
  return findAccountById(id);
}

function updateStatus(id, status) {
  run(`UPDATE accounts SET status=${esc(status)} WHERE id=${esc(id)}`);
  return findAccountById(id);
}

function updatePassword(id, salt, passwordHash) {
  run(
    `UPDATE accounts SET salt=${esc(salt)}, password_hash=${esc(passwordHash)}
     WHERE id=${esc(id)}`
  );
  return findAccountById(id);
}

function deleteAccount(id) {
  run(`DELETE FROM accounts WHERE id=${esc(id)}`);
}

module.exports = {
  init,
  ensureAdmin,
  findAccount,
  findAccountById,
  listAccounts,
  createAccount,
  updateStatus,
  updatePassword,
  deleteAccount,
  hashPassword,
};
