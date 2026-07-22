import colyseus from 'colyseus';
import { ArenaState, Player, Resource } from './schema/ArenaState.js';
import { BotManager } from './BotManager.js';
const { Room } = colyseus;
export class ArenaRoom extends Room {
    constructor() {
        super(...arguments);
        this.maxClients = 100;
        this.bullets = [];
        this.botManager = null;
        this.botCount = 0;
    }
    onCreate(options) {
        this.setState(new ArenaState());
        // 读取机器人数量配置（客户端传参优先，否则用环境变量默认值）
        this.botCount = options.botCount !== undefined ? Number(options.botCount) : Number(process.env.BOT_COUNT || 0);
        this.botCount = Math.max(0, Math.min(20, this.botCount));
        // Listen to messages from clients
        this.onMessage('move', (client, data) => {
            const player = this.state.players.get(client.sessionId);
            if (player) {
                player.x = data.x;
                player.y = data.y;
                player.rotation = data.rotation;
            }
        });
        this.onMessage('shoot', (client, data) => {
            const shooter = this.state.players.get(client.sessionId);
            if (!shooter)
                return;
            const bulletSpeed = 0.9 + shooter.level * 0.05; // speed scales with level
            const shots = shooter.multiShot;
            const spread = 0.15; // radians spread between bullets
            for (let i = 0; i < shots; i++) {
                // Calculate offset rotation if multiple shots
                const offset = (shots > 1) ? ((i - (shots - 1) / 2)) * spread : 0;
                const finalRotation = data.rotation + offset;
                // Create bullet on server
                this.bullets.push({
                    id: Math.random().toString(36).substr(2, 9),
                    shooterId: client.sessionId,
                    x: data.x + Math.cos(finalRotation) * 40,
                    y: data.y + Math.sin(finalRotation) * 40,
                    rotation: finalRotation,
                    speed: bulletSpeed,
                    damage: (15 + shooter.level * 5) * shooter.bulletSizeMultiplier, // damage scales with level and size
                    lifeTime: 2000 // 2 seconds in milliseconds
                });
                // Broadcast to other clients for rendering
                this.broadcast('shoot', {
                    clientId: client.sessionId,
                    x: data.x,
                    y: data.y,
                    rotation: finalRotation,
                    level: shooter.level,
                    speed: bulletSpeed,
                    sizeMultiplier: shooter.bulletSizeMultiplier
                });
            }
        });
        // Setup game loop
        this.setSimulationInterval((deltaTime) => this.update(deltaTime), 1000 / 30);
        // Spawn resources periodically
        this.resourceInterval = setInterval(() => this.spawnResource(), 3000);
        // Periodically refresh all map resources (every 30 seconds)
        setInterval(() => {
            // Clear non-drop resources
            const keys = Array.from(this.state.resources.keys());
            for (const key of keys) {
                if (!key.startsWith('drop_')) {
                    this.state.resources.delete(key);
                }
            }
            // Respawn fresh batch
            for (let i = 0; i < 50; i++) {
                this.spawnResource();
            }
        }, 30000);
        // Initial resources
        for (let i = 0; i < 50; i++) {
            this.spawnResource();
        }
        // 初始化机器人管理器
        this.botManager = new BotManager(this.state.players, this.state.resources, (event, data) => this.broadcast(event, data), this.bullets);
        // 如果配置了机器人数量，立即生成
        if (this.botCount > 0) {
            this.botManager.spawnBots(this.botCount);
        }
        // 支持动态调整机器人
        this.onMessage('set_bots', (client, data) => {
            const count = Math.max(0, Math.min(20, Number(data.count) || 0));
            if (this.botManager) {
                this.botManager.removeAll();
                if (count > 0) {
                    this.botManager.spawnBots(count);
                }
            }
            this.botCount = count;
            console.log(`[Room] 机器人数量调整为: ${count}`);
        });
        console.log('onCreate finished. Resources size:', this.state.resources.size, 'Bots:', this.botCount);
    }
    onJoin(client, options) {
        console.log(client.sessionId, 'joined!');
        const nickname = options.nickname || `Player_${Math.floor(Math.random() * 1000)}`;
        const x = Math.random() * 2000;
        const y = Math.random() * 2000;
        const player = new Player(client.sessionId, nickname, x, y);
        this.state.players.set(client.sessionId, player);
        console.log('Server state players size:', this.state.players.size);
    }
    onLeave(client, consented) {
        console.log(client.sessionId, 'left!');
        this.state.players.delete(client.sessionId);
    }
    onDispose() {
        console.log('Room disposed');
        clearInterval(this.resourceInterval);
    }
    update(deltaTime) {
        // 更新机器人 AI
        if (this.botManager) {
            this.botManager.update(deltaTime);
        }
        const players = Array.from(this.state.players.values());
        // Update bullets and check collisions
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const bullet = this.bullets[i];
            bullet.x += Math.cos(bullet.rotation) * (bullet.speed * deltaTime);
            bullet.y += Math.sin(bullet.rotation) * (bullet.speed * deltaTime);
            bullet.lifeTime -= deltaTime;
            if (bullet.lifeTime <= 0 || bullet.x < 0 || bullet.x > 2000 || bullet.y < 0 || bullet.y > 2000) {
                this.bullets.splice(i, 1);
                continue;
            }
            let hit = false;
            for (const player of players) {
                if (player.id === bullet.shooterId)
                    continue;
                const dx = player.x - bullet.x;
                const dy = player.y - bullet.y;
                const distance = Math.hypot(dx, dy);
                // Find shooter to get their current size multiplier, or default to 1 if disconnected
                const shooter = this.state.players.get(bullet.shooterId);
                const bulletRadius = 8 * (shooter ? shooter.bulletSizeMultiplier : 1);
                // Tank radius ~20, dynamic bullet radius => collision radius
                if (distance < 20 + bulletRadius) {
                    hit = true;
                    if (player.shield > 0) {
                        // Damage shield first
                        if (player.shield >= bullet.damage) {
                            player.shield -= bullet.damage;
                        }
                        else {
                            const remainingDamage = bullet.damage - player.shield;
                            player.shield = 0;
                            player.hp -= remainingDamage;
                        }
                    }
                    else {
                        player.hp -= bullet.damage;
                    }
                    if (player.hp <= 0) {
                        // Player death
                        const shooter = this.state.players.get(bullet.shooterId);
                        // Broadcast kill event
                        this.broadcast('kill', {
                            killer: shooter ? shooter.nickname : 'Unknown',
                            victim: player.nickname,
                            killerKills: shooter ? shooter.kills + 1 : 0
                        });
                        if (shooter) {
                            shooter.kills++;
                            shooter.exp += player.level * 50; // Give exp for kill
                            // Level up check for shooter
                            const expNeeded = shooter.level * 100;
                            if (shooter.exp >= expNeeded) {
                                shooter.level++;
                                shooter.exp -= expNeeded;
                                shooter.maxHp += 20;
                                shooter.hp = shooter.maxHp;
                            }
                        }
                        // Drop a big resource where the player died
                        const dropId = `drop_${Date.now()}`;
                        this.state.resources.set(dropId, new Resource(dropId, player.x, player.y, player.level * 20));
                        // Respawn killed player
                        player.hp = 100;
                        player.maxHp = 100;
                        player.shield = 0;
                        player.multiShot = 1;
                        player.level = 1;
                        player.exp = 0;
                        player.bulletSizeMultiplier = 1;
                        player.attackSpeedMultiplier = 1;
                        player.speedMultiplier = 1;
                        player.x = Math.random() * 2000;
                        player.y = Math.random() * 2000;
                    }
                    break;
                }
            }
            if (hit) {
                this.bullets.splice(i, 1);
            }
        }
        // Collision detection for resources
        const resources = Array.from(this.state.resources.values());
        for (const player of players) {
            for (const resource of resources) {
                // Simple circle collision
                const dx = player.x - resource.x;
                const dy = player.y - resource.y;
                const distance = Math.hypot(dx, dy);
                // Tank radius ~20, resource radius ~10 => pickup radius ~30
                if (distance < 30) {
                    // Pickup resource
                    if (resource.type === 'exp') {
                        player.exp += resource.value;
                        // Level up check
                        const expNeeded = player.level * 100;
                        if (player.exp >= expNeeded) {
                            player.level++;
                            player.exp -= expNeeded;
                            player.maxHp += 20;
                            player.hp = player.maxHp;
                        }
                    }
                    else if (resource.type === 'health') {
                        player.hp = Math.min(player.maxHp, player.hp + resource.value);
                    }
                    else if (resource.type === 'shield') {
                        player.shield = Math.min(200, player.shield + resource.value);
                    }
                    else if (resource.type === 'multishot') {
                        player.multiShot = Math.min(5, player.multiShot + 1); // Max 5 projectiles
                    }
                    else if (resource.type === 'bullet_size') {
                        player.bulletSizeMultiplier = Math.min(3, player.bulletSizeMultiplier + 0.5); // Max 3x size
                    }
                    else if (resource.type === 'attack_speed') {
                        player.attackSpeedMultiplier = Math.min(3, player.attackSpeedMultiplier + 0.5); // Max 3x speed
                    }
                    else if (resource.type === 'move_speed') {
                        player.speedMultiplier = Math.min(2, player.speedMultiplier + 0.2); // Max 2x move speed
                    }
                    // Remove resource
                    this.state.resources.delete(resource.id);
                }
            }
        }
    }
    spawnResource() {
        if (this.state.resources.size >= 200)
            return;
        const id = `res_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const x = Math.random() * 2000;
        const y = Math.random() * 2000;
        // Determine type randomly
        const rand = Math.random();
        let type = 'exp';
        let value = 10;
        if (rand > 0.95) {
            type = 'multishot';
            value = 1;
        }
        else if (rand > 0.90) {
            type = 'bullet_size';
            value = 1;
        }
        else if (rand > 0.85) {
            type = 'attack_speed';
            value = 1;
        }
        else if (rand > 0.80) {
            type = 'move_speed';
            value = 1;
        }
        else if (rand > 0.70) {
            type = 'shield';
            value = 50;
        }
        else if (rand > 0.60) {
            type = 'health';
            value = 30;
        }
        const resource = new Resource(id, x, y, value, type);
        this.state.resources.set(id, resource);
    }
}
