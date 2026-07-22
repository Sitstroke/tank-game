var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Schema, type, MapSchema } from '@colyseus/schema';
export class Player extends Schema {
    constructor(id, nickname, x, y) {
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
__decorate([
    type('string')
], Player.prototype, "id", void 0);
__decorate([
    type('string')
], Player.prototype, "nickname", void 0);
__decorate([
    type('number')
], Player.prototype, "x", void 0);
__decorate([
    type('number')
], Player.prototype, "y", void 0);
__decorate([
    type('number')
], Player.prototype, "rotation", void 0);
__decorate([
    type('number')
], Player.prototype, "hp", void 0);
__decorate([
    type('number')
], Player.prototype, "maxHp", void 0);
__decorate([
    type('number')
], Player.prototype, "shield", void 0);
__decorate([
    type('number')
], Player.prototype, "multiShot", void 0);
__decorate([
    type('number')
], Player.prototype, "level", void 0);
__decorate([
    type('number')
], Player.prototype, "exp", void 0);
__decorate([
    type('number')
], Player.prototype, "kills", void 0);
__decorate([
    type('number')
], Player.prototype, "bulletSizeMultiplier", void 0);
__decorate([
    type('number')
], Player.prototype, "attackSpeedMultiplier", void 0);
__decorate([
    type('number')
], Player.prototype, "speedMultiplier", void 0);
export class Resource extends Schema {
    constructor(id, x, y, value, type = 'exp') {
        super();
        this.id = id;
        this.x = x;
        this.y = y;
        this.value = value;
        this.type = type;
    }
}
__decorate([
    type('string')
], Resource.prototype, "id", void 0);
__decorate([
    type('number')
], Resource.prototype, "x", void 0);
__decorate([
    type('number')
], Resource.prototype, "y", void 0);
__decorate([
    type('number')
], Resource.prototype, "value", void 0);
__decorate([
    type('string')
], Resource.prototype, "type", void 0);
export class ArenaState extends Schema {
    constructor() {
        super(...arguments);
        this.players = new MapSchema();
        this.resources = new MapSchema();
    }
}
__decorate([
    type({ map: Player })
], ArenaState.prototype, "players", void 0);
__decorate([
    type({ map: Resource })
], ArenaState.prototype, "resources", void 0);
