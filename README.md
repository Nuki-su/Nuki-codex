# 动画角色登录系统（demo）

动画角色登录页 + 用户主页 + 注册页 + 忘记密码页 + 管理后台，前端与后端分离存放，
数据保存在本机 **MySQL** 数据库中。

## 目录结构

```text
demo/
├── backend/                # 后端
│   ├── server.js           # Node 服务器（端口 3000，提供页面与 API）
│   └── db.js               # MySQL 数据库层
├── frontend/               # 前端（纯 HTML/CSS/JS，无构建步骤）
│   ├── index.html          # 登录页（动画角色）
│   ├── register.html       # 注册页
│   ├── forgot.html         # 忘记密码页
│   ├── admin.html          # 管理后台
│   ├── user.html           # 用户主页
│   └── README.md           # 登录页说明
├── start.bat               # 一键本地启动
└── README.md               # 本文件
```

## 每次重启后怎么启动（本地运行）

这个系统默认就是**本地运行**：网页在 `http://localhost:3000`，数据库是本机 MySQL（`127.0.0.1:3306`）。
电脑重启、或 Codex 重启后，服务器**不会自动运行**，按下面三步恢复即可：

1. **启动 MySQL 服务**
   - 双击 `start.bat` 会自动尝试启动 `MySQL80` 服务（可能需要管理员权限）；
   - 或手动：任务管理器 → 服务 → 找到 `MySQL80` → 右键启动；
   - 或管理员命令行执行：`net start MySQL80`
2. **启动本地服务器**
   - 双击 `start.bat`（或在项目目录打开命令行执行 `node backend\server.js`）
   - 或者用 PowerShell：`powershell -ExecutionPolicy Bypass -File start-server.ps1`
   - 窗口里出现"已启动"提示后，服务器就运行了（这个窗口要一直开着）
3. **打开页面**
   - 浏览器访问 **http://localhost:3000**
   - 管理员账号：`admin`，密码 `123456`

### 如果 3000 端口被占用（改了没生效 / 页面打不开）

说明旧的服务器进程还在占着端口：

1. 命令行执行：`netstat -ano | findstr :3000`，记下最后一列的 PID
2. 结束它：`taskkill /F /PID 上面查到的PID`
3. 再重新双击 `start.bat`

### 怎么"改回本地"（恢复默认配置）

- 网页服务器：默认就是本地 `http://localhost:3000`，不需要改
- 数据库：默认连接本机 MySQL `127.0.0.1:3306`，账号 `root`，密码 `123456`，库 `login_system`
- 如果你之前设置过环境变量（`MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_DB`），
  改回本地的方法：删除这些环境变量，或把它们设回上面的默认值；也可以直接在 `backend\db.js` 顶部改回默认值
- 如果本机 MySQL root 密码不是 `123456`：启动前先设置 `MYSQL_PASSWORD=你的密码`，
  或在 `backend\db.js` 顶部把 `MYSQL_PASSWORD` 改成你的密码（这属于本机个性化配置，不算改远端）

## 部署到 Railway（上线公网）

项目已经改造成"部署就绪"版本：数据库改用跨平台的 `mysql2` 连接库，所有配置走环境变量，
Railway 可以直接跑。

1. 前置：确认代码已推送到 GitHub（`Nuki-su/Nuki-codex`）
2. 打开 https://railway.app ，用 GitHub 账号登录
3. New Project → Deploy from GitHub repo → 选择 `Nuki-codex` → Deploy
4. 添加 MySQL：New → Database → Add MySQL
5. 在应用服务的 Variables 里添加 **DATABASE_URL**，值用 Railway 的变量引用：
   `${{ MySQL.MYSQL_PRIVATE_URL }}`
   （也就是把 MySQL 提供的连接串整个喂给 `DATABASE_URL`，代码通过它连接数据库）
6. 可选：在 Variables 里设置 `ADMIN_PASSWORD`（管理员密码）和 `KEY_SECRET`
   （密钥需与 `frontend/forgot.html` 里显示的值一致）
7. 部署完成后，打开 Railway 生成的域名（形如 `https://xxx.up.railway.app`）
8. 以后更新代码：本地 `git commit` 并推送，Railway 会自动重新部署

说明：
- Railway 有免费额度（每月约 $5），这个小项目基本够用；MySQL 插件按用量计费
- 登录会话保存在内存中，Railway 重启后需要重新登录（演示场景可接受）
- 部署后请务必通过 `ADMIN_PASSWORD` 修改管理员默认密码

## 部署到国内服务器（阿里云 / 腾讯云轻量）

适合国内访问，推荐购买一台**轻量应用服务器**（2 核 2G 起步，Ubuntu 22.04，活动价一般
几十到一百多元一年）。项目已兼容 Linux（mysql2 连接库，无 Windows 依赖）。

### 方式一：命令行一键脚本（推荐）

1. 把整个 `demo` 文件夹上传到服务器（可用宝塔面板、SFTP 工具，或 `scp -r`）
2. SSH 登录服务器，进入 demo 目录执行：
   ```bash
   bash deploy.sh
   ```
3. 脚本会自动：装 Node.js 20 + MySQL → 建库 `login_system` 和专用账号 `app` →
   生成 `.env`（DATABASE_URL 指向本机 MySQL）→ `npm install`（国内镜像）→
   pm2 常驻启动，服务器重启也会自动拉起
4. 改 `.env` 里的 `ADMIN_PASSWORD`（管理员密码）
5. 云控制台安全组放行 **3000 端口**，访问 `http://服务器公网IP:3000`

### 方式二：宝塔面板（图形界面）

1. 服务器装宝塔面板，在面板里安装 **Nginx + MySQL 5.7/8.0 + Node 20**
2. 宝塔建一个 MySQL 数据库和专用用户，记下账号密码
3. 上传 `demo` 文件夹（比如放到 `/www/wwwroot/login`），进入目录执行
   `npm install --registry=https://registry.npmmirror.com`
4. 在项目目录创建 `.env`，填：
   ```ini
   DATABASE_URL=mysql://数据库用户:密码@127.0.0.1:3306/数据库名
   ADMIN_PASSWORD=你的管理员密码
   KEY_SECRET=swjhaoshuaiya
   ```
5. 命令行执行 `npm start` 或用 pm2 启动：`pm2 start backend/server.js --name login-system`
6. 安全组放行 3000 端口（或用宝塔反向代理把域名/80 端口指到 3000）

### 注意事项

- 数据库专用账号不要用 root；`.env` 里不要提交真实密码（`.gitignore` 已忽略 `.env`）
- 首次启动会自动建表（幂等），不会动已有数据
- 想用域名 + HTTPS：装 Nginx，反向代理 `域名:80/443 → 127.0.0.1:3000`，再用
  宝塔或 certbot 申请证书
- 上线后记得改 `ADMIN_PASSWORD`，并撤销之前暴露的 GitHub 令牌

## 页面流程

```text
登录页 http://localhost:3000
  ├─ 点击「立即注册」→ 注册页 /register.html → 注册成功（弹窗"你成功啦"）→ 返回登录页
  ├─ 点击「忘记密码？」→ 忘记密码页 /forgot.html → 验证密钥 → 设置新密码 → 返回登录页
  └─ 登录成功
       ├─ 管理员（admin / 123456）→ 管理后台 /admin.html
       └─ 普通用户 → 用户主页 /user.html（显示"你终于到达这里了"）
```

## 功能

- 登录页：四个动画角色（眼睛跟随鼠标、随机眨眼、输密码遮眼、显示密码偷看、登录失败摇头）
- 注册页：账号 + 密码 + 确认密码 + 随机验证码；账号不能与数据库重复；不允许注册 `admin`
- 忘记密码页：账号 + 密钥 + 新密码；点击钥匙显示密钥内容（`swjhaoshuaiya`），带复制按钮
  - 密钥在前端校验，后端也会再次校验，防止绕过前端直接改密码
- 用户主页：简洁居中，核心文案"你终于到达这里了"
- 管理后台（仅管理员）：添加账号、启用/禁用、删除；可管理注册用户

## 数据库（MySQL）

- 数据库：`login_system`，表：`accounts`（id、username、salt、password_hash、role、status、created_at）
- 密码使用 SHA-256 加盐哈希保存，不存明文
- 默认管理员：`admin / 123456`（首次启动自动创建，不能被禁用或删除）
- 连接方式：`backend\db.js` 使用 `mysql2` 连接库，通过环境变量读取配置，代码里不写死任何凭据：
  - 优先使用 `DATABASE_URL`（格式 `mysql://用户:密码@主机:端口/数据库名`，Railway 填 `${{ MySQL.MYSQL_PRIVATE_URL }}`）
  - 兼容 `DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_DATABASE` 和 Railway 的 `MYSQL*` 变量
  - 本地开发：复制 `.env.example` 为 `.env` 并填写（`.env` 已被 git 忽略，不会提交密码）
  - 首次运行前需要安装依赖：`pnpm install` 或 `npm install`（start.bat / start-server.ps1 会自动执行）

## 页面与接口

| 地址 | 说明 |
| --- | --- |
| `/` | 动画角色登录页 |
| `/register.html` | 注册页 |
| `/forgot.html` | 忘记密码页 |
| `/admin.html` | 管理后台（仅管理员） |
| `/user.html` | 用户主页（登录用户） |

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/login` | POST | 登录，返回 token |
| `/api/register` | POST | 注册（role=user，status=active） |
| `/api/verify-key` | POST | 验证账号 + 密钥（忘记密码第一步） |
| `/api/forgot-password` | POST | 修改密码（忘记密码第二步，后端再次校验密钥） |
| `/api/logout` | POST | 退出登录 |
| `/api/accounts` | GET | 账号列表（需登录） |
| `/api/accounts` | POST | 添加账号（需管理员） |
| `/api/accounts/:id` | PATCH | 修改账号状态（需管理员） |
| `/api/accounts/:id` | DELETE | 删除账号（需管理员） |

## 移动到桌面

> **重要**：移动/复制前，先关掉正在运行的服务器（任务管理器里结束 `node.exe`，
> 否则文件夹被占用会提示"无法移动"）。

任选一种方式：

1. **手动复制（最稳，推荐）**：
   - 打开资源管理器，进入 `C:\Users\Nuki\Documents\Codex\2026-08-14\cu-r\outputs\demo`
   - 全选：`backend`、`frontend`、`start.bat`、`README.md` 这四个
   - 复制（Ctrl+C）→ 打开 `C:\Users\Nuki\Desktop\demo` → 粘贴（Ctrl+V）
2. **一键脚本**：双击本目录下的 `移动到桌面demo.bat`，会自动复制到 `C:\Users\Nuki\Desktop\demo`
3. **PowerShell 命令**：在 PowerShell 里执行：
   ```powershell
   $src = "C:\Users\Nuki\Documents\Codex\2026-08-14\cu-r\outputs\demo"
   $dst = "C:\Users\Nuki\Desktop\demo"
   Copy-Item "$src\backend", "$src\frontend", "$src\start.bat", "$src\README.md" -Destination $dst -Recurse -Force
   ```
   或者直接运行脚本：`powershell -ExecutionPolicy Bypass -File move-to-desktop.ps1`

移动完成后，在桌面的 `demo` 文件夹里双击 `start.bat` 即可启动（http://localhost:3000）。
确认桌面版正常后，工作区里的旧副本可以自行删除。

## 直接用 PowerShell 启动（不用 bat）

在项目根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File start-server.ps1
```

或者手动粘贴这几行（效果一样）：

```powershell
Set-Location "C:\Users\Nuki\Documents\Codex\2026-08-14\cu-r\outputs\demo"
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = "C:\Users\Nuki\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" }
& $node "backend\server.js"
```

如果 MySQL 没在运行，先执行：

```powershell
$svc = Get-Service MySQL80 -ErrorAction SilentlyContinue
if ($svc -and $svc.Status -ne "Running") { Start-Service MySQL80 }
```
