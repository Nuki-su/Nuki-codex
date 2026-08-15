#!/usr/bin/env bash
# ============================================
# 国内服务器一键部署（Ubuntu 22.04 参考）
# 用法：把整个 demo 文件夹上传到服务器后，进入目录执行：
#       bash deploy.sh
# 会安装 Node.js + MySQL，创建数据库和专用账号，配置 .env，
# 并用 pm2 让项目常驻运行（服务器重启后自动启动）。
# ============================================
set -e

echo "== 1/6 更新系统并安装基础工具 =="
sudo apt-get update -y
sudo apt-get install -y curl git build-essential

echo "== 2/6 安装 Node.js 20 =="
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "== 3/6 安装 MySQL =="
if ! command -v mysql >/dev/null 2>&1; then
  sudo apt-get install -y mysql-server
  sudo systemctl enable --now mysql
fi

echo "== 4/6 创建数据库和专用账号 =="
read -sp "请设置数据库专用账号 app 的密码（避免用 @ : / 等特殊字符）: " DB_PASS
echo
sudo mysql <<SQL
CREATE DATABASE IF NOT EXISTS login_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'app'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON login_system.* TO 'app'@'localhost';
FLUSH PRIVILEGES;
SQL

echo "== 5/6 配置 .env =="
if [ ! -f .env ]; then
  cp .env.example .env
fi
sed -i "s|^DATABASE_URL=.*|DATABASE_URL=mysql://app:${DB_PASS}@127.0.0.1:3306/login_system|" .env
sed -i "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=change_me|" .env
sed -i "s|^KEY_SECRET=.*|KEY_SECRET=swjhaoshuaiya|" .env
echo "已生成 .env（请手动修改 ADMIN_PASSWORD=change_me 为你的管理员密码）"

echo "== 6/6 安装依赖并用 pm2 常驻启动 =="
npm install --registry=https://registry.npmmirror.com
sudo npm install -g pm2
pm2 start backend/server.js --name login-system
pm2 save
pm2 startup

echo ""
echo "============================================"
echo "部署完成！"
echo "访问：http://服务器公网IP:3000"
echo "（记得在云控制台的安全组/防火墙放行 3000 端口）"
echo "管理员账号：admin   密码：.env 里 ADMIN_PASSWORD 设置的值"
echo "============================================"
