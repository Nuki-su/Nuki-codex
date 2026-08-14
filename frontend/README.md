# 动画角色登录页（CareerCompass 风格）

仿照 CareerCompass 的登录页设计，用纯 HTML / CSS / JavaScript 实现，零依赖、单文件，直接双击就能运行。

## 运行整个系统（推荐）

这个登录页是完整系统的一部分，包含管理后台和用户页面：

1. 回到项目根目录 `demo`，双击 `start.bat`
2. 浏览器打开 **http://localhost:3000**
3. 管理员登录：账号 `admin`，密码 `123456` → 进入管理后台，可添加账号、启用/禁用、删除
4. 普通用户用管理员添加的账号（或自己注册的账号）登录 → 进入用户主页
5. 登录页点「立即注册」→ 注册页（账号 + 密码 + 确认密码 + 验证码）→ 注册成功后返回登录页
6. 登录页点「忘记密码？」→ 忘记密码页（账号 + 密钥 + 新密码，点击钥匙显示密钥内容）

账号数据保存在本机 **MySQL** 数据库（`login_system` 库的 `accounts` 表）。详见项目根目录的 `README.md`。

> 电脑或 Codex 重启后，服务器不会自动运行。恢复方法：先确认 MySQL80 服务在运行，
> 再双击 `start.bat`，最后打开 http://localhost:3000。详细步骤见上级目录 `README.md` 的
> 「每次重启后怎么启动（本地运行）」。

## 设计亮点

- 左侧 4 个动画角色（紫色、黑色、橙色、黄色），眼睛会跟随鼠标移动
- 紫色、黑色角色会随机眨眼
- 输入账号时：角色互相对视、微微伸长"关注"你
- 输入密码时：角色转头回避，紫色角色还会用手遮住眼睛
- 点击"显示密码"时：角色看向远处，紫色角色偶尔偷看
- 登录失败时：角色摇头、橙色角色露出难过的表情
- 按钮悬停：文字滑出、紫色背景 + 箭头滑入
- 小屏幕下自动隐藏角色区域，只保留表单

## 怎么打开

### 方式一：直接打开

双击 `index.html`，或用浏览器打开即可。

### 方式二：VS Code 里预览

1. 打开 VS Code
2. 菜单：文件 → 打开文件夹 → 选择 `animated-login-page` 这个文件夹
3. 安装扩展 **Live Server**（或右键 `index.html` → Open with Live Server）
4. 浏览器会自动打开预览，并且改代码后实时刷新

如果要在 VS Code 里直接让 Codex 帮你改这个页面：先装 **Codex – OpenAI's coding agent** 扩展，然后在 Codex 面板里打开这个文件夹就行。

### 方式三：本地服务器（需要 Node.js）

```bash
npx serve .
```

然后在浏览器访问 http://localhost:3000

## 演示参数

在浏览器地址栏加参数可以快速预览不同角色状态：

- `index.html?state=email` —— 输入账号状态（内部动画状态名沿用 email）
- `index.html?state=password` —— 输入密码状态（角色遮眼回避）
- `index.html?state=show` —— 显示密码状态（角色偷看）

## 常见修改

- 文案：`index.html` 里所有中文/英文文字都可以直接改
- 角色颜色：搜索 `.char-purple` / `.char-black` / `.char-orange` / `.char-yellow` 修改背景色
- 校验规则：文件末尾 `form.addEventListener("submit", ...)` 里的账号非空判断和密码长度
- 接入后端：把 `login-form` 的提交处理换成真实的接口请求即可

## 参考来源

设计参考：

- 原项目 CareerCompass：https://github.com/arsh342/careercompass
- 21st.dev 动画登录组件（已下架）：aghasisahakyan1/animated-characters-login-page
- 原生实现参考：https://github.com/guohaolian/animatedlogin
