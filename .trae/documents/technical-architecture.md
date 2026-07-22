## 1. 架构设计
```mermaid
graph TD
    subgraph Frontend["前端 (Client)"]
        UI["React 18 / Vue 3 (UI 渲染)"]
        Engine["Pixi.js / Phaser (游戏渲染引擎)"]
        Network["WebSocket Client"]
    end
    
    subgraph Backend["后端 (Server)"]
        Node["Node.js (游戏逻辑)"]
        Colyseus["Colyseus (房间状态管理/同步)"]
    end
    
    subgraph Data["数据层"]
        Redis["Redis (缓存与排行)"]
        Postgres["PostgreSQL (持久化数据)"]
    end
    
    UI --> Engine
    Engine <--> Network
    Network <--> Colyseus
    Colyseus <--> Node
    Node <--> Redis
    Node <--> Postgres
```

## 2. 技术说明
- **前端 UI**：React@18 + TailwindCSS + Vite (处理大厅、排行榜、HUD)
- **前端游戏引擎**：Pixi.js (处理坦克、地图、子弹的高性能 WebGL 渲染)
- **后端**：Node.js + Colyseus (处理房间状态、客户端同步、权威服务器逻辑)
- **实时通信**：WebSocket
- **数据存储**：Redis (高速缓存、单局排行榜) + PostgreSQL (持久化玩家数据、全球榜单)

## 3. 路由定义
| 路由 | 用途 |
|-------|---------|
| / | 游戏主界面 (大厅) |
| /play | 游戏战斗页面 (Canvas 渲染区域) |

## 4. API 与通信定义
**WebSocket 消息事件 (Client -> Server):**
- `join`: 加入游戏房间
- `move`: 移动指令 (x, y, 角度)
- `shoot`: 开火指令
- `upgrade`: 属性加点指令
- `evolve`: 坦克进化指令

**WebSocket 状态同步 (Server -> Client):**
- `state`: 房间全量/增量状态同步 (包含玩家位置、血量、资源状态等)
- `event_kill`: 击杀播报

## 5. 服务端架构图
```mermaid
graph TD
    A["Client"] <-->|WebSocket| B["Colyseus Room"]
    B --> C["Player System (移动, 属性)"]
    B --> D["Combat System (碰撞, 伤害, 击杀)"]
    B --> E["Resource System (生成, 拾取)"]
    C --> F["State Sync"]
    D --> F
    E --> F
    F -->|Patch| A
```

## 6. 数据模型
### 6.1 数据模型定义
```mermaid
erDiagram
    PLAYER {
        string id PK
        string nickname
        int total_kills
        int max_level
        int max_survival_time
    }
```

### 6.2 DDL
```sql
CREATE TABLE IF NOT EXISTS players (
    id VARCHAR(255) PRIMARY KEY,
    nickname VARCHAR(255) NOT NULL,
    total_kills INT DEFAULT 0,
    max_level INT DEFAULT 1,
    max_survival_time INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```