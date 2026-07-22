import { Schema, type, MapSchema } from '@colyseus/schema';

export class Player extends Schema {
  @type('string') id: string;
  @type('string') nickname: string;
  @type('number') x: number;
  @type('number') y: number;
  @type('number') rotation: number;
  @type('number') hp: number;
  @type('number') maxHp: number;
  @type('number') shield: number;
  @type('number') multiShot: number;
  @type('number') level: number;
  @type('number') exp: number;
  @type('number') kills: number;
  @type('number') bulletSizeMultiplier: number;
  @type('number') attackSpeedMultiplier: number;
  @type('number') speedMultiplier: number;
  
  constructor(id: string, nickname: string, x: number, y: number) {
    super();
    this.id = id;
    this.nickname = nickname;
    this.x = x;
    this.y = y;
    this.rotation = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.shield = 0;
    this.multiShot = 1;
    this.level = 1;
    this.exp = 0;
    this.kills = 0;
    this.bulletSizeMultiplier = 1;
    this.attackSpeedMultiplier = 1;
    this.speedMultiplier = 1;
  }
}

export class Resource extends Schema {
  @type('string') id: string;
  @type('number') x: number;
  @type('number') y: number;
  @type('number') value: number;
  @type('string') type: string; // 'exp', 'health', 'shield', 'multishot'
  
  constructor(id: string, x: number, y: number, value: number, type: string = 'exp') {
    super();
    this.id = id;
    this.x = x;
    this.y = y;
    this.value = value;
    this.type = type;
  }
}

export class ArenaState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
  @type({ map: Resource }) resources = new MapSchema<Resource>();
}
