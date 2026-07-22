/**
 * AI 机器人管理器
 * 为钢铁乱斗添加电脑玩家
 */
import { Player } from './schema/ArenaState.js';
const BOT_NAMES = [
    '钢蛋', '铁甲小宝', '机械战警', '无敌风火轮', '坦克杀手',
    '炮炮兵', '钢铁侠', '瓦力', '大黄蜂', '擎天柱',
    '红蜘蛛', '声波', '震荡波', '闪电', '铁皮',
    '爵士', '救护车', '探长', '横炮', '飞毛腿'
];
export class BotManager {
    constructor(players, resources, broadcast, bullets) {
        this.bots = new Map();
        this.sessionIdCounter = 0;
        this.players = players;
        this.resources = resources;
        this.broadcast = broadcast;
        this.bullets = bullets;
    }
    /**
     * 生成指定数量的机器人
     */
    spawnBots(count) {
        for (let i = 0; i < count; i++) {
            this.spawnBot();
        }
        console.log(`[BotManager] 已生成 ${count} 个机器人`);
    }
    /**
     * 生成单个机器人
     */
    spawnBot() {
        const id = `bot_${++this.sessionIdCounter}`;
        const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
        const x = 100 + Math.random() * 1800;
        const y = 100 + Math.random() * 1800;
        const player = new Player(id, name, x, y);
        player.hp = 100;
        player.maxHp = 100;
        this.players.set(id, player);
        const personalities = ['aggressive', 'defensive', 'looter'];
        const personality = personalities[Math.floor(Math.random() * personalities.length)];
        this.bots.set(id, {
            player,
            targetX: x,
            targetY: y,
            targetTimer: 0,
            shootCooldown: 0,
            personality
        });
        return player;
    }
    /**
     * 在每帧更新中调用
     */
    update(deltaTime) {
        for (const [id, bot] of this.bots) {
            const player = bot.player;
            // 更新冷却
            bot.targetTimer -= deltaTime;
            bot.shootCooldown -= deltaTime;
            // 找最近的敌人
            let nearestEnemy = null;
            let nearestDist = Infinity;
            let nearestResource = null;
            for (const [pid, other] of this.players) {
                if (pid === id)
                    continue;
                const dx = other.x - player.x;
                const dy = other.y - player.y;
                const dist = Math.hypot(dx, dy);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestEnemy = other;
                }
            }
            // 找最近的资源
            let nearestRes = null;
            for (const [rid, res] of this.resources) {
                const dx = res.x - player.x;
                const dy = res.y - player.y;
                const dist = Math.hypot(dx, dy);
                if (!nearestRes || dist < nearestRes.dist) {
                    nearestRes = { x: res.x, y: res.y, dist };
                }
            }
            // 根据性格决定行为
            switch (bot.personality) {
                case 'aggressive':
                    // 攻击性：追击敌人
                    if (nearestEnemy && nearestDist < 500) {
                        bot.targetX = nearestEnemy.x;
                        bot.targetY = nearestEnemy.y;
                        // 射程内就射击
                        if (nearestDist < 400 && bot.shootCooldown <= 0) {
                            this.botShoot(id, player, nearestEnemy);
                            bot.shootCooldown = 300 + Math.random() * 200;
                        }
                    }
                    else if (nearestRes && nearestRes.dist < 600) {
                        bot.targetX = nearestRes.x;
                        bot.targetY = nearestRes.y;
                    }
                    else if (bot.targetTimer <= 0) {
                        // 随机游走
                        bot.targetX = 100 + Math.random() * 1800;
                        bot.targetY = 100 + Math.random() * 1800;
                        bot.targetTimer = 2000 + Math.random() * 3000;
                    }
                    break;
                case 'defensive':
                    // 防守型：保持距离射击
                    if (nearestEnemy && nearestDist < 400) {
                        // 远离敌人
                        const awayX = player.x - (nearestEnemy.x - player.x) * 0.5;
                        const awayY = player.y - (nearestEnemy.y - player.y) * 0.5;
                        bot.targetX = Math.max(20, Math.min(1980, awayX));
                        bot.targetY = Math.max(20, Math.min(1980, awayY));
                        if (bot.shootCooldown <= 0) {
                            this.botShoot(id, player, nearestEnemy);
                            bot.shootCooldown = 400 + Math.random() * 300;
                        }
                    }
                    else if (player.hp < player.maxHp * 0.5 && nearestRes) {
                        // 残血找资源
                        bot.targetX = nearestRes.x;
                        bot.targetY = nearestRes.y;
                    }
                    else if (bot.targetTimer <= 0) {
                        bot.targetX = 100 + Math.random() * 1800;
                        bot.targetY = 100 + Math.random() * 1800;
                        bot.targetTimer = 3000 + Math.random() * 4000;
                    }
                    break;
                case 'looter':
                    // 拾荒型：专注捡资源
                    if (nearestRes && nearestRes.dist < 800) {
                        bot.targetX = nearestRes.x;
                        bot.targetY = nearestRes.y;
                        // 看到敌人跑
                        if (nearestEnemy && nearestDist < 300) {
                            const awayX = player.x - (nearestEnemy.x - player.x) * 0.8;
                            const awayY = player.y - (nearestEnemy.y - player.y) * 0.8;
                            bot.targetX = Math.max(20, Math.min(1980, awayX));
                            bot.targetY = Math.max(20, Math.min(1980, awayY));
                        }
                    }
                    else if (nearestEnemy && nearestDist < 250 && bot.shootCooldown <= 0) {
                        this.botShoot(id, player, nearestEnemy);
                        bot.shootCooldown = 500 + Math.random() * 400;
                    }
                    else if (bot.targetTimer <= 0) {
                        bot.targetX = 100 + Math.random() * 1800;
                        bot.targetY = 100 + Math.random() * 1800;
                        bot.targetTimer = 1000 + Math.random() * 2000;
                    }
                    break;
            }
            // 移动向目标
            const moveSpeed = 3 * (player.speedMultiplier || 1);
            const dx = bot.targetX - player.x;
            const dy = bot.targetY - player.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 20) {
                const step = Math.min(moveSpeed, dist);
                player.x += (dx / dist) * step;
                player.y += (dy / dist) * step;
                player.rotation = Math.atan2(dy, dx);
            }
            // 边界限制
            player.x = Math.max(20, Math.min(1980, player.x));
            player.y = Math.max(20, Math.min(1980, player.y));
        }
    }
    /**
     * 机器人射击
     */
    botShoot(botId, shooter, target) {
        const rotation = Math.atan2(target.y - shooter.y, target.x - shooter.x);
        // 加一些随机偏差（根据等级降低偏差）
        const aimError = Math.max(0.05, 0.3 - shooter.level * 0.03);
        const finalRotation = rotation + (Math.random() - 0.5) * aimError * 2;
        const bulletSpeed = 0.9 + shooter.level * 0.05;
        const shots = shooter.multiShot;
        const spread = 0.15;
        for (let i = 0; i < shots; i++) {
            const offset = (shots > 1) ? ((i - (shots - 1) / 2)) * spread : 0;
            const r = finalRotation + offset;
            this.bullets.push({
                id: Math.random().toString(36).substr(2, 9),
                shooterId: botId,
                x: shooter.x + Math.cos(r) * 40,
                y: shooter.y + Math.sin(r) * 40,
                rotation: r,
                speed: bulletSpeed,
                damage: (15 + shooter.level * 5) * shooter.bulletSizeMultiplier,
                lifeTime: 2000
            });
        }
        // 通知客户端
        this.broadcast('shoot', {
            clientId: botId,
            x: shooter.x,
            y: shooter.y,
            rotation: finalRotation,
            level: shooter.level,
            speed: bulletSpeed,
            sizeMultiplier: shooter.bulletSizeMultiplier
        });
    }
    /**
     * 获取机器人数量
     */
    getBotCount() {
        return this.bots.size;
    }
    /**
     * 检查是否是机器人
     */
    isBot(sessionId) {
        return this.bots.has(sessionId);
    }
    /**
     * 移除所有机器人
     */
    removeAll() {
        for (const [id] of this.bots) {
            this.players.delete(id);
        }
        this.bots.clear();
        console.log('[BotManager] 已移除所有机器人');
    }
}
