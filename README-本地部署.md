# 钢铁乱斗 (Steel Arena) - 本地联机版

## 快速开始

### 第一步：构建前端（仅首次）
双击 `build.bat`，等待构建完成。

### 第二步：启动服务器
双击 `start.bat`

浏览器打开 `http://localhost:3001` 即可开始游戏。

### 第三步：邀请朋友联机
**方案一：内网穿透（推荐，免费）**
1. 双击 `start-public.bat`
2. 等几秒后会看到类似 `bore.pub:xxxxx` 的地址
3. 把地址发给朋友，他们在浏览器打开就能加入

**方案二：局域网**
你和朋友连同一个 WiFi，朋友在浏览器输入 `http://你的局域网IP:3001`

**方案三：VPN 组网**
如果你和朋友都用同一款 VPN（如 Tailscale/ZeroTier），互相 ping 通后直接连局域网 IP。

### 关闭服务器
- 直接关闭 `start.bat` 或 `start-public.bat` 的窗口
- 或双击 `stop.bat`

---

## 电脑玩家（AI 机器人）

在大厅界面可以选择电脑玩家数量（0~8 个），也可以在 `.env` 文件中设置默认值：

```
BOT_COUNT=3    # 启动时的默认电脑数量
```

三种机器人性格：
- 🔴 **攻击型**：主动追击敌人，打得凶狠
- 🔵 **防守型**：保持距离射击，残血会找补给
- 🟢 **拾荒型**：专注捡资源发育，遇敌才反击

---

## 开发模式

如果你想修改代码并热更新：
1. 双击 `dev.bat`
2. 前端访问 `http://localhost:5173`（热更新），后端在 `ws://localhost:3001`
3. 修改 `api/` 下的服务器代码需要重启（关掉 dev.bat 窗口重开）

---

## 内网穿透说明

本方案使用 [bore](https://github.com/ekzhang/bore) 进行内网穿透，免费、无需注册、无需域名。

公开服务器地址格式：`bore.pub:端口号`

注意：
- 每次重启 `start-public.bat` 地址都会变化
- 朋友需要能访问国外网络（bore.pub 服务器在美国）
- 如果延迟较高，可以考虑用 Cloudflare Tunnel 或自建 frp

---

## 文件说明

| 文件 | 作用 |
|------|------|
| `start.bat` | 启动游戏服务器 |
| `stop.bat` | 关闭游戏服务器 |
| `start-public.bat` | 启动服务器 + 内网穿透（一键公开） |
| `tunnel.bat` | 单独启动内网穿透（服务器已运行） |
| `build.bat` | 构建前端（首次运行） |
| `dev.bat` | 开发模式（前端热更新） |
| `.env` | 服务器配置（端口、默认机器人数量） |
| `bore.exe` | 内网穿透工具 |

---

## 技术栈

- **前端**: React 18 + PixiJS v8 + Tailwind CSS + Zustand
- **后端**: Node.js + Express + Colyseus (WebSocket)
- **联机**: WebSocket 实时状态同步
