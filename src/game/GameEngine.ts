import { Application, Graphics, Text, Container } from 'pixi.js';
import * as Colyseus from 'colyseus.js';

export class GameEngine {
  private app: Application;
  private room: Colyseus.Room;
  
  private players: Map<string, Container> = new Map();
  private resources: Map<string, Graphics> = new Map();
  
  // A container for the world to handle camera pan
  private world: Container;
  
  // Reference to current player for camera follow
  private currentPlayerId: string = '';
  private isDestroyed: boolean = false;
  private static initLock: Promise<void> | null = null;

  constructor(room: Colyseus.Room) {
    this.room = room;
    this.currentPlayerId = room.sessionId;
    
    this.app = new Application();
    
    this.world = new Container();
    
    // @ts-ignore
    window.__gameEngine = this;
  }

  public async init(container: HTMLDivElement) {
    // Wait for any previous PIXI initialization to finish
    while (GameEngine.initLock) {
      await GameEngine.initLock;
    }

    let releaseLock: () => void;
    GameEngine.initLock = new Promise(resolve => {
      releaseLock = resolve;
    });

    try {
      await this.app.init({
        resizeTo: window,
        backgroundColor: 0xf5f5f4, // zinc-100 (off-white)
        antialias: true,
      });
    } finally {
      if (releaseLock!) {
        releaseLock();
      }
      GameEngine.initLock = null;
    }

    if (this.isDestroyed) {
      if (this.app.renderer) {
        this.app.destroy(true, { children: true, texture: true });
      }
      return;
    }
    
    container.appendChild(this.app.canvas as HTMLCanvasElement);
    
    this.app.stage.addChild(this.world);
    
    // Draw grid to ensure we see something
    this.drawGrid();
    
    // Initialize existing entities from room state immediately
    console.log('Room state players size at init:', this.room.state.players.size);
    this.room.state.players.forEach((player: any, sessionId: string) => {
      this.addPlayer(player, sessionId);
    });
    this.room.state.resources.forEach((resource: any, id: string) => {
      this.addResource(resource, id);
    });
    
    this.setupNetworkListeners();
    this.setupInput();
    
    this.app.ticker.add((ticker) => {
      this.update(ticker.deltaTime);
    });
  }
  
  private drawGrid() {
    const grid = new Graphics();
    
    // Draw 2000x2000 grid
    for (let i = 0; i <= 2000; i += 50) {
      grid.moveTo(i, 0).lineTo(i, 2000);
      grid.moveTo(0, i).lineTo(2000, i);
    }
    grid.stroke({ width: 1, color: 0xe5e5e5 }); // zinc-200 for grid lines
    
    this.world.addChild(grid);
  }
  
  private setupNetworkListeners() {
    this.room.onStateChange((state) => {
      // console.log("State changed", state.players.size);
    });
    
    this.room.state.players.onAdd((player: any, sessionId: string) => {
        console.log('Player onAdd:', sessionId);
        try {
          // Avoid duplicate add if already present
          if (!this.players.has(sessionId)) {
            this.addPlayer(player, sessionId);
          }
          
          player.onChange(() => {
            this.updatePlayer(player, sessionId);
          });
        } catch (e) {
          console.error('Error in onAdd player:', e);
        }
      });
    
    this.room.state.players.onRemove((player: any, sessionId: string) => {
      this.removePlayer(sessionId);
    });
    
    this.room.state.resources.onAdd((resource: any, id: string) => {
      // Avoid duplicate add if already present
      if (!this.resources.has(id)) {
        this.addResource(resource, id);
      }
    });
    
    this.room.state.resources.onRemove((resource: any, id: string) => {
      this.removeResource(id);
    });
    
    this.room.onMessage('shoot', (data) => {
      this.createBullet(data.x, data.y, data.rotation, data.level || 1, data.speed || 0.9, data.clientId, data.sizeMultiplier || 1);
    });
  }
  
  private addPlayer(playerState: any, sessionId: string) {
    console.log('Adding player:', sessionId, playerState.x, playerState.y);
    const container = new Container();
    
    // Tank body
    const body = new Graphics();
    const isMe = sessionId === this.currentPlayerId;
    const color = isMe ? 0x3b82f6 : 0xef4444; // blue for me, red for enemies
    
    body.circle(0, 0, 20);
    body.fill(color);
    
    // Tank barrel
    const barrel = new Graphics();
    barrel.rect(0, -5, 30, 10);
    barrel.fill(0x71717a);
    
    // Name tag
    const nameText = new Text({
      text: playerState.nickname,
      style: {
        fontFamily: 'Arial',
        fontSize: 14,
        fill: 0x3f3f46, // zinc-700 instead of white for better contrast on off-white bg
        align: 'center',
        fontWeight: 'bold'
      }
    });
    nameText.anchor.set(0.5);
    nameText.y = -35;
    
    // HP bar
    const hpBarBg = new Graphics();
    hpBarBg.rect(-20, -25, 40, 5).fill(0xe4e4e7); // zinc-200 for better visibility on off-white
    
    const hpBar = new Graphics();
    hpBar.rect(-20, -25, 40, 5).fill(0x22c55e);
    
    // Shield ring
    const shieldRing = new Graphics();
    shieldRing.circle(0, 0, 26);
    shieldRing.stroke({ width: 3, color: 0x3b82f6, alpha: 0 }); // Initially invisible
    
    container.addChild(barrel, body, nameText, hpBarBg, hpBar, shieldRing);
    container.x = playerState.x;
    container.y = playerState.y;
    container.rotation = playerState.rotation;
    
    this.world.addChild(container);
    this.players.set(sessionId, container);
  }
  
  private updatePlayer(playerState: any, sessionId: string) {
    const container = this.players.get(sessionId);
    if (container) {
      // Linear interpolation could be added here for smoother movement
      container.x = playerState.x;
      container.y = playerState.y;
      container.rotation = playerState.rotation;
      
      // Update HP bar
      const hpBar = container.children[4] as any;
      if (hpBar && hpBar.clear) {
        hpBar.clear();
        const hpPercent = Math.max(0, Math.min(1, playerState.hp / playerState.maxHp));
        hpBar.rect(-20, -25, 40 * hpPercent, 5).fill(0x22c55e);
      }
      
      // Update Shield ring
      const shieldRing = container.children[5] as any;
      if (shieldRing && shieldRing.clear) {
        shieldRing.clear();
        if (playerState.shield > 0) {
          shieldRing.circle(0, 0, 26);
          // Opacity based on shield amount, maxing out at 200
          const alpha = Math.min(1, 0.3 + (playerState.shield / 200) * 0.7);
          shieldRing.stroke({ width: 3, color: 0x3b82f6, alpha });
        }
      }
    }
  }
  
  private removePlayer(sessionId: string) {
    const container = this.players.get(sessionId);
    if (container) {
      this.world.removeChild(container);
      container.destroy();
      this.players.delete(sessionId);
    }
  }
  
  private addResource(resourceState: any, id: string) {
    const resource = new Graphics();
    
    if (resourceState.type === 'exp') {
      // Hexagon for exp
      resource.poly([
        0, -10, 8.6, -5, 8.6, 5, 0, 10, -8.6, 5, -8.6, -5
      ]);
      resource.fill(0xeab308); // yellow-500
    } else if (resourceState.type === 'health') {
      // Cross for health
      resource.poly([
        -4, -12, 4, -12, 4, -4, 12, -4, 12, 4, 4, 4, 4, 12, -4, 12, -4, 4, -12, 4, -12, -4, -4, -4
      ]);
      resource.fill(0xef4444); // red-500
    } else if (resourceState.type === 'shield') {
      // Diamond for shield
      resource.poly([
        0, -12, 10, 0, 0, 12, -10, 0
      ]);
      resource.fill(0x3b82f6); // blue-500
    } else if (resourceState.type === 'multishot') {
      // Star for multishot
      resource.poly([
        0, -12, 3, -4, 11, -3, 5, 2, 6, 10, 0, 6, -6, 10, -5, 2, -11, -3, -3, -4
      ]);
      resource.fill(0xa855f7); // purple-500
    } else if (resourceState.type === 'bullet_size') {
      // Large circle
      resource.circle(0, 0, 12).fill(0xf97316); // orange-500
    } else if (resourceState.type === 'attack_speed') {
      // Triangle pointing up
      resource.poly([0, -12, 10, 6, -10, 6]).fill(0x14b8a6); // teal-500
    } else if (resourceState.type === 'move_speed') {
      // Bolt / Lightning shape approximation (or just a fast-forward double triangle)
      resource.poly([-5, -10, 5, -10, 5, -2, 12, -2, -2, 12, -2, 4, -12, 4]).fill(0x06b6d4); // cyan-500
    } else {
      resource.circle(0, 0, 10).fill(0xeab308);
    }
    
    resource.x = resourceState.x;
    resource.y = resourceState.y;
    
    this.world.addChild(resource);
    this.resources.set(id, resource);
  }
  
  private removeResource(id: string) {
    const resource = this.resources.get(id);
    if (resource) {
      this.world.removeChild(resource);
      resource.destroy();
      this.resources.delete(id);
    }
  }
  
  private createBullet(x: number, y: number, rotation: number, level: number, speedMs: number, shooterId: string, sizeMultiplier: number = 1) {
    const bullet = new Graphics();
    
    // Dynamic bullet appearance based on level
    const size = Math.min(25, 6 + level * 2) * sizeMultiplier;
    const colors = [0xef4444, 0xf97316, 0xeab308, 0x22c55e, 0x14b8a6, 0x3b82f6, 0x8b5cf6, 0xd946ef, 0xf43f5e];
    const color = colors[Math.min(level - 1, colors.length - 1)];

    if (level < 3) {
      // Circle
      bullet.circle(0, 0, size).fill(color);
    } else if (level < 5) {
      // Triangle pointing right
      bullet.poly([
        -size/2, -size,
        size, 0,
        -size/2, size
      ]).fill(color);
    } else if (level < 7) {
      // Diamond
      bullet.poly([
        0, -size,
        size, 0,
        0, size,
        -size, 0
      ]).fill(color);
    } else {
      // Spiky shape
      bullet.poly([
        size, 0,
        size/2, size/2,
        0, size,
        -size/2, size/2,
        -size, 0,
        -size/2, -size/2,
        0, -size,
        size/2, -size/2
      ]).fill(color);
    }
    
    // Spawn at the end of barrel
    const spawnX = x + Math.cos(rotation) * 40;
    const spawnY = y + Math.sin(rotation) * 40;
    
    bullet.x = spawnX;
    bullet.y = spawnY;
    bullet.rotation = rotation;
    
    this.world.addChild(bullet);
    
    // Convert ms speed to frame speed (~60fps)
    const speed = speedMs * 16.66;
    const tick = () => {
      bullet.x += Math.cos(rotation) * speed;
      bullet.y += Math.sin(rotation) * speed;
      
      let hit = false;
      for (const [id, player] of this.players.entries()) {
        if (id === shooterId) continue;
        const dx = player.x - bullet.x;
        const dy = player.y - bullet.y;
        if (Math.hypot(dx, dy) < 20 + 8 * sizeMultiplier) {
          hit = true;
          break;
        }
      }
      
      // Remove if out of bounds (naive check) or hit player
      if (hit || bullet.x < 0 || bullet.x > 2000 || bullet.y < 0 || bullet.y > 2000) {
        this.app.ticker.remove(tick);
        this.world.removeChild(bullet);
        bullet.destroy();
      }
    };
    
    this.app.ticker.add(tick);
  }
  
  private eventListeners: Array<{ type: string, listener: any, target: any }> = [];

  private setupInput() {
    const keys: Record<string, boolean> = {};
    let mouseX = 0;
    let mouseY = 0;
    let isMouseDown = false;
    
    const onKeyDown = (e: KeyboardEvent) => keys[e.code.toLowerCase()] = true;
    const onKeyUp = (e: KeyboardEvent) => keys[e.code.toLowerCase()] = false;
    const onMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onMouseDown = () => isMouseDown = true;
    const onMouseUp = () => isMouseDown = false;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    this.eventListeners.push(
      { target: window, type: 'keydown', listener: onKeyDown },
      { target: window, type: 'keyup', listener: onKeyUp },
      { target: window, type: 'mousemove', listener: onMouseMove },
      { target: window, type: 'mousedown', listener: onMouseDown },
      { target: window, type: 'mouseup', listener: onMouseUp }
    );
    
    let lastShootTime = 0;
    
    this.app.ticker.add(() => {
      const myPlayer = this.room.state.players.get(this.currentPlayerId);
      if (!myPlayer) {
        return;
      }
      
      let dx = 0;
      let dy = 0;
      const baseSpeed = 8;
      const speed = baseSpeed * (myPlayer.speedMultiplier || 1);
      
      if (keys['keyw'] || keys['arrowup']) dy -= speed;
      if (keys['keys'] || keys['arrowdown']) dy += speed;
      if (keys['keya'] || keys['arrowleft']) dx -= speed;
      if (keys['keyd'] || keys['arrowright']) dx += speed;
      
      // Calculate rotation towards mouse
      const worldMouseX = mouseX - this.world.x;
      const worldMouseY = mouseY - this.world.y;
      
      const rotation = Math.atan2(worldMouseY - myPlayer.y, worldMouseX - myPlayer.x);
      
      if (dx !== 0 || dy !== 0 || rotation !== myPlayer.rotation) {
        let newX = myPlayer.x + dx;
        let newY = myPlayer.y + dy;
        
        // Boundaries
        newX = Math.max(20, Math.min(1980, newX));
        newY = Math.max(20, Math.min(1980, newY));
        
        this.room.send('move', { x: newX, y: newY, rotation });
        
        // 客户端预判：立即移动坦克，不等服务器回传
        const myContainer = this.players.get(this.currentPlayerId);
        if (myContainer) {
          myContainer.x = newX;
          myContainer.y = newY;
          myContainer.rotation = rotation;
        }
      }
      
      const baseCooldown = 200;
      const cooldown = baseCooldown / (myPlayer.attackSpeedMultiplier || 1);
      
      if (isMouseDown && Date.now() - lastShootTime > cooldown) {
        this.room.send('shoot', { x: myPlayer.x, y: myPlayer.y, rotation });
        lastShootTime = Date.now();
      }
    });
  }
  
  private update(delta: number) {
    // Camera follow logic
    const myPlayer = this.players.get(this.currentPlayerId);
    if (myPlayer) {
      // Center the camera on the player
      const targetX = this.app.screen.width / 2 - myPlayer.x;
      const targetY = this.app.screen.height / 2 - myPlayer.y;
      
      // Smooth camera interpolation
      this.world.x += (targetX - this.world.x) * 0.1;
      this.world.y += (targetY - this.world.y) * 0.1;
    } else {
      // If we haven't found our player yet, center on 1000,1000 (middle of map)
      const targetX = this.app.screen.width / 2 - 1000;
      const targetY = this.app.screen.height / 2 - 1000;
      this.world.x += (targetX - this.world.x) * 0.1;
      this.world.y += (targetY - this.world.y) * 0.1;
    }
  }
  
  public destroy() {
    this.isDestroyed = true;

    // Clean up event listeners
    this.eventListeners.forEach(({ target, type, listener }) => {
      target.removeEventListener(type, listener);
    });
    this.eventListeners = [];

    if (this.app) {
      try {
        if (this.app.renderer) {
          if (this.app.canvas && this.app.canvas.parentNode) {
            this.app.canvas.parentNode.removeChild(this.app.canvas);
          }
          this.app.destroy(true, { children: true, texture: true });
        }
      } catch (e) {
        console.error('Error destroying PIXI app:', e);
      }
    }
  }
}