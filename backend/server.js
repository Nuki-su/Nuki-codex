// ============================================
// 本地服务器（后端）：登录页 + 用户主页 + 注册页 + 忘记密码 + 管理后台 + 账号 API
// 数据存储：MySQL（mysql2 连接库，见同目录 db.js）
// 前端页面位于 ../frontend
// 启动：npm start  →  http://localhost:3000（或环境变量 PORT 指定的端口）
// ============================================

require("dotenv").config();

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// 先检查依赖是否安装，缺 mysql2 / dotenv 时给出明确提示而不是直接崩
let db;
try {
  db = require("./db");
} catch (e) {
  console.error("[错误] 缺少依赖（mysql2 / dotenv），请先安装依赖：");
  console.error("  方式一：运行 start-server.ps1 或 start.bat（会自动安装）");
  console.error("  方式二：pnpm install --registry=https://registry.npmmirror.com");
  console.error("         或 npm install");
  process.exit(1);
}

const PROJECT_ROOT = path.join(__dirname, "..");
const FRONTEND_DIR = path.join(PROJECT_ROOT, "frontend");
const LOGIN_PAGE = path.join(FRONTEND_DIR, "index.html");

const PORT = Number(process.env.PORT || 3000);
// 忘记密码页的密钥（前后端共用同一份，部署时可用环境变量 KEY_SECRET 覆盖）
const KEY_SECRET = process.env.KEY_SECRET || "swjhaoshuaiya";
// 首次启动自动创建的管理员密码（部署时务必用环境变量 ADMIN_PASSWORD 修改）
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "123456";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".ico": "image/x-icon",
};

// ============ 初始化数据库 ============
async function bootstrap() {
  let cfg;
  try {
    cfg = db.info();
  } catch (e) {
    console.error("[数据库] " + e.message);
    console.error("[提示] Railway 上请把 DATABASE_URL 设置为 ${{ MySQL.MYSQL_PRIVATE_URL }}；");
    console.error("[提示] 本地请复制 .env.example 为 .env 并填写后重启。");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL && !process.env.DB_HOST && !process.env.MYSQLHOST) {
    console.warn("[数据库] 未设置 DATABASE_URL / DB_HOST / MYSQLHOST，已使用默认本地地址。");
    console.warn("[数据库] Railway 上请确认 MySQL 已创建并关联到本服务（DATABASE_URL 指向它）。");
  }
  console.log(
    `[数据库] 连接目标：${cfg.host}:${cfg.port}，用户 ${cfg.user}，库 ${cfg.database}${cfg.viaUrl ? "（来源：DATABASE_URL）" : ""}`
  );
  for (let i = 1; i <= 10; i++) {
    try {
      await db.init();
      await db.ensureAdmin(ADMIN_USERNAME, ADMIN_PASSWORD);
      return;
    } catch (e) {
      lastErr = e;
      console.error(`[数据库] 第 ${i} 次连接失败：${e.message}`);
      if (i < 10) await new Promise((r) => setTimeout(r, 5000));
    }
  }
  console.error("[数据库] 初始化失败，请检查：");
  console.error("  1) MySQL 服务是否已启动（服务名 MySQL80）");
  console.error("  2) 连接配置是否正确（DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_DATABASE）");
  console.error("  3) 依赖是否已安装（缺少 mysql2 会报 Cannot find module）");
  console.error("  4) 如果部署在 Railway，确认 MySQL 插件已关联到服务并注入 MYSQL* 变量");
  process.exit(1);
}

// ============ 会话（内存存储，重启后需重新登录） ============
const sessions = new Map();

function issueSession(username, role) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { username, role, exp: Date.now() + 8 * 3600 * 1000 });
  return token;
}

function getToken(req) {
  const h = req.headers["authorization"] || "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}

function getSession(req) {
  const token = getToken(req);
  if (!token) return null;
  const s = sessions.get(token);
  if (!s) return null;
  if (s.exp < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return s;
}

function invalidateUserSessions(username) {
  for (const [token, s] of sessions) {
    if (s.username === username) sessions.delete(token);
  }
}

// ============ 工具 ============
function publicAccount(a) {
  return { id: a.id, username: a.username, role: a.role, status: a.status, createdAt: a.createdAt };
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(res, filePath) {
  fs.readFile(filePath, (err, buf) => {
    if (err) return sendJSON(res, 404, { error: "Not Found" });
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(buf);
  });
}

const USERNAME_RE = /^[\w\u4e00-\u9fa5-]{2,32}$/;

// ============ 路由 ============
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;

  try {
    // 登录
    if (p === "/api/login" && req.method === "POST") {
      const body = await readBody(req);
      const account = String(body.account || "").trim();
      const password = String(body.password || "");
      if (!account || !password) return sendJSON(res, 400, { error: "请输入账号和密码" });
      const user = await db.findAccount(account);
      if (!user || user.passwordHash !== db.hashPassword(password, user.salt)) {
        return sendJSON(res, 401, { error: "账号或密码错误" });
      }
      if (user.status === "disabled") return sendJSON(res, 403, { error: "账号已被禁用" });
      const token = issueSession(user.username, user.role);
      return sendJSON(res, 200, { token, username: user.username, role: user.role });
    }

    // 注册（公开接口，role=user、status=active，不允许注册 admin）
    if (p === "/api/register" && req.method === "POST") {
      const body = await readBody(req);
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      if (!USERNAME_RE.test(username)) {
        return sendJSON(res, 400, { error: "账号需为 2-32 位字母、数字、中文、下划线或短横线" });
      }
      if (password.length < 6) return sendJSON(res, 400, { error: "密码至少需要 6 位字符" });
      if (username.toLowerCase() === "admin") {
        return sendJSON(res, 400, { error: "账号已存在" });
      }
      if (await db.findAccount(username)) return sendJSON(res, 400, { error: "账号已存在" });
      const salt = crypto.randomBytes(8).toString("hex");
      const account = await db.createAccount({
        username,
        salt,
        passwordHash: db.hashPassword(password, salt),
        role: "user",
        status: "active",
      });
      return sendJSON(res, 201, publicAccount(account));
    }

    // 忘记密码：第一步验证账号 + 密钥（密钥必须在后端校验）
    if (p === "/api/verify-key" && req.method === "POST") {
      const body = await readBody(req);
      const account = String(body.account || "").trim();
      const key = String(body.key || "");
      if (!account) return sendJSON(res, 400, { error: "请输入账号" });
      const user = await db.findAccount(account);
      if (!user) return sendJSON(res, 404, { error: "账号不存在" });
      if (key !== KEY_SECRET) return sendJSON(res, 403, { error: "密钥错误" });
      return sendJSON(res, 200, { ok: true, username: user.username });
    }

    // 忘记密码：第二步修改密码（后端再次校验密钥，防止只靠前端判断）
    if (p === "/api/forgot-password" && req.method === "POST") {
      const body = await readBody(req);
      const account = String(body.account || "").trim();
      const key = String(body.key || "");
      const newPassword = String(body.newPassword || "");
      if (!account) return sendJSON(res, 400, { error: "请输入账号" });
      const user = await db.findAccount(account);
      if (!user) return sendJSON(res, 404, { error: "账号不存在" });
      if (key !== KEY_SECRET) return sendJSON(res, 403, { error: "密钥错误" });
      if (newPassword.length < 6) return sendJSON(res, 400, { error: "新密码至少需要 6 位字符" });
      const salt = crypto.randomBytes(8).toString("hex");
      await db.updatePassword(user.id, salt, db.hashPassword(newPassword, salt));
      invalidateUserSessions(user.username);
      return sendJSON(res, 200, { ok: true, username: user.username });
    }

    // 退出
    if (p === "/api/logout" && req.method === "POST") {
      const token = getToken(req);
      if (token) sessions.delete(token);
      return sendJSON(res, 200, { ok: true });
    }

    // 账号列表（登录用户可查看）
    if (p === "/api/accounts" && req.method === "GET") {
      const s = getSession(req);
      if (!s) return sendJSON(res, 401, { error: "未登录" });
      const accounts = await db.listAccounts();
      return sendJSON(res, 200, {
        username: s.username,
        role: s.role,
        accounts: accounts.map(publicAccount),
      });
    }

    // 添加账号（管理员）
    if (p === "/api/accounts" && req.method === "POST") {
      const s = getSession(req);
      if (!s) return sendJSON(res, 401, { error: "未登录" });
      if (s.role !== "admin") return sendJSON(res, 403, { error: "需要管理员权限" });
      const body = await readBody(req);
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      if (!USERNAME_RE.test(username)) {
        return sendJSON(res, 400, { error: "账号需为 2-32 位字母、数字、中文、下划线或短横线" });
      }
      if (password.length < 6) return sendJSON(res, 400, { error: "密码至少需要 6 位字符" });
      if (await db.findAccount(username)) return sendJSON(res, 400, { error: "账号已存在" });
      const salt = crypto.randomBytes(8).toString("hex");
      const account = await db.createAccount({
        username,
        salt,
        passwordHash: db.hashPassword(password, salt),
        role: "user",
        status: body.status === "disabled" ? "disabled" : "active",
      });
      return sendJSON(res, 201, publicAccount(account));
    }

    // 修改账号状态（管理员）
    if (p.startsWith("/api/accounts/") && req.method === "PATCH") {
      const s = getSession(req);
      if (!s) return sendJSON(res, 401, { error: "未登录" });
      if (s.role !== "admin") return sendJSON(res, 403, { error: "需要管理员权限" });
      const id = p.slice("/api/accounts/".length);
      const target = await db.findAccountById(id);
      if (!target) return sendJSON(res, 404, { error: "账号不存在" });
      const body = await readBody(req);
      if (body.status !== "active" && body.status !== "disabled") {
        return sendJSON(res, 400, { error: "状态只能是 active 或 disabled" });
      }
      if (target.role === "admin" && body.status === "disabled") {
        return sendJSON(res, 400, { error: "不能禁用管理员账号" });
      }
      const updated = await db.updateStatus(id, body.status);
      return sendJSON(res, 200, publicAccount(updated));
    }

    // 删除账号（管理员）
    if (p.startsWith("/api/accounts/") && req.method === "DELETE") {
      const s = getSession(req);
      if (!s) return sendJSON(res, 401, { error: "未登录" });
      if (s.role !== "admin") return sendJSON(res, 403, { error: "需要管理员权限" });
      const id = p.slice("/api/accounts/".length);
      const target = await db.findAccountById(id);
      if (!target) return sendJSON(res, 404, { error: "账号不存在" });
      if (target.role === "admin") return sendJSON(res, 400, { error: "不能删除管理员账号" });
      await db.deleteAccount(id);
      return sendJSON(res, 200, { ok: true });
    }

    // 静态页面（前端）
    if (p === "/" || p === "/index.html") return serveStatic(res, LOGIN_PAGE);
    if (
      p === "/register.html" ||
      p === "/forgot.html" ||
      p === "/admin.html" ||
      p === "/user.html"
    ) {
      return serveStatic(res, path.join(FRONTEND_DIR, path.basename(p)));
    }
    if (p === "/README.md") return serveStatic(res, path.join(PROJECT_ROOT, "README.md"));

    sendJSON(res, 404, { error: "Not Found" });
  } catch (e) {
    console.error("[路由错误]", e);
    sendJSON(res, 500, { error: "服务器内部错误" });
  }
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error(`端口 ${PORT} 已被占用，请先关闭占用程序后重试。`);
  } else {
    console.error(e);
  }
  process.exit(1);
});

bootstrap().then(() => {
  server.listen(PORT, () => {
    console.log("========================================");
    console.log("  动画角色登录系统已启动（MySQL）");
    console.log(`  访问地址：http://localhost:${PORT}`);
    console.log(`  管理员：${ADMIN_USERNAME} / ${ADMIN_PASSWORD}`);
    console.log("========================================");
  });
});
