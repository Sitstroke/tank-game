import { build, rotation } from '../../shared/maps'
import { Grid, Ground, circle } from '../../shared/physics'
import {
  Tank,
  Box,
  Point,
  Effect,
  Input,
  Shot,
  Zone,
  Loot,
  Frame,
  HZ,
  ROUND,
  R,
  FIRE_TICKS,
  neutral,
  tank,
  volley,
  weapons,
  dist,
  delta,
  clamp,
  towards,
  advance,
} from '../../shared/model'
import { botInput, Paths } from './BotManager'
import { collect, gain, spend } from './inventory'

const botNames = [
  '赤狐',
  '砂砾',
  '飞鱼',
  '飓风',
  '橙子',
  '海盐',
  '猎隼',
  '火花',
  '小麦',
  '铁皮',
  '白鲨',
  '薄荷',
  '弹簧',
]
const random = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]
type Driver = { last: Input; pending: Input[]; at: number; blocked: boolean }
export class Simulation {
  tick = 0
  epoch = 0
  until = 0
  order = rotation()
  tanks: Tank[] = []
  drivers = new Map<number, Driver>()
  shots: Shot[] = []
  zones: Zone[] = []
  events: Effect[] = []
  loot: Loot[] = []
  terrainRev = 0
  lootRev = 0
  ground: Ground
  paths: Paths
  stale = false
  private actors = new Grid<Tank>()
  private serial = 0
  fired = 0
  constructor(index?: number) {
    this.change(index)
  }
  get people() {
    return this.tanks.filter((t) => !t.bot).length
  }
  get bots() {
    return this.tanks.length - this.people
  }
  get next() {
    return this.order[0]
  }
  resetInput(t: Tank) {
    const last = { ...neutral(), slot: t.slot, aim: t.aim }
    this.drivers.set(t.id, { last, at: this.tick, pending: [], blocked: false })
  }
  change(index = this.order.shift()!) {
    if (!this.order.length) this.order = rotation(index)
    this.ground = new Ground(build(index))
    this.paths = new Paths(this.ground)
    this.stale = false
    this.epoch++
    this.until = this.tick + ROUND
    this.terrainRev++
    this.events = []
    this.loot = []
    this.shots = []
    this.zones = []
    for (const t of this.tanks) {
      t.x = -100
      t.y = -100
    }
    for (const t of this.tanks) this.spawn(t)
    this.refill(true)
  }
  // A reset starts a new life and cancels all pending actions of affected players.
  resetCombatants(exempt: Set<number>) {
    const targets = this.tanks.filter((t) => !exempt.has(t.id))
    this.shots = this.shots.filter((s) => exempt.has(s.owner))
    this.zones = this.zones.filter((z) => exempt.has(z.owner))
    this.events = this.events.filter((e) => exempt.has(e.who))
    for (const t of targets) {
      const life = t.life + 1
      Object.assign(t, tank(t.id, t.name, t.bot), { life, x: -100, y: -100 })
    }
    for (const t of targets) this.spawn(t)
  }
  spawn(t: Tank) {
    let score = -1,
      point = random(this.paths.nodes)
    for (let i = 0; i < 70; i++) {
      const p = random(this.paths.nodes)
      let min = 900
      for (const other of this.tanks) if (other !== t) min = Math.min(min, dist(p, other))
      for (const z of this.zones) min = Math.min(min, dist(p, z))
      if (this.ground.on(p, 'grass')) min *= 0.7
      if (min > score) {
        point = p
        score = min
      }
      if (score > 600) break
    }
    Object.assign(t, point, { spawn: this.tick + 42, reveal: 0, boost: 0, jam: 0 })
    this.resetInput(t)
  }
  add(name: string, bot = false) {
    const t = tank(++this.serial, name, bot)
    this.tanks.push(t)
    this.spawn(t)
    if (!bot) this.balance()
    return t
  }
  remove(t: Tank) {
    this.drivers.delete(t.id)
    this.tanks = this.tanks.filter((o) => o !== t)
    if (!t.bot) this.balance()
  }
  balance() {
    if (!this.people) {
      this.tanks = []
      this.drivers.clear()
      return
    }
    while (this.tanks.length < 12) {
      const name = botNames.find((n) => !this.tanks.some((t) => t.bot && t.name === n))
      this.add(name ?? '巡逻车', true)
    }
  }
  drop(kind: number) {
    const map = this.ground.field.index
    let p: Point
    for (let i = 0; i < 50; i++) {
      p = random(this.paths.nodes)
      const x = p.x - 1280,
        y = p.y - 1280
      const hot =
        map === 0
          ? Math.hypot(x, y) < 540
          : map === 1
            ? Math.abs(Math.hypot(x, y) - 970) < 210
            : map === 2
              ? Math.hypot(Math.abs(x) - 610, y) < 480
              : true
      if (!hot && i < 24 && Math.random() < 0.91) continue
      if (
        !this.loot.some((l) => dist(l, p) < 75) &&
        !this.ground.on(p, 'boost') &&
        !this.tanks.some((t) => dist(p, t) < 55)
      ) {
        this.loot.push({ ...p, id: ++this.serial, kind, value: 10 })
        this.lootRev++
        break
      }
    }
  }
  refill(full = false) {
    this.loot = this.loot.filter((l) => l.kind >= 7)
    this.lootRev++
    // 提高经验彩豆密度：70 颗经验豆 + 22 个成长补给
    for (let i = 0; i < 70; i++) this.drop(0)
    for (let i = 0; i < 22; i++) this.drop(random([1, 1, 2, 2, 3, 4, 5, 6]))
    if (full) for (let i = 0; i < 16; i++) this.drop(7 + (i % 8))
  }
  input(t: Tank, m: Input) {
    const d = this.drivers.get(t.id)
    if (
      !d ||
      !m ||
      m.epoch !== this.epoch ||
      m.life !== t.life ||
      !Number.isSafeInteger(m.seq) ||
      m.seq <= (d.pending.at(-1) ?? d.last).seq ||
      ![m.dx, m.dy, m.aim].every(Number.isFinite) ||
      ![0, 1, 2].includes(m.slot) ||
      d.pending.length >= 12
    )
      return
    d.pending.push({
      epoch: m.epoch,
      life: m.life,
      seq: m.seq,
      dx: clamp(m.dx, -1, 1),
      dy: clamp(m.dy, -1, 1),
      aim: clamp(m.aim, -Math.PI, Math.PI),
      main: m.main === true,
      alt: m.alt === true,
      slot: m.slot,
      replace: Number.isSafeInteger(m.replace) ? m.replace : 0,
    })
  }
  fx(type: Effect['type'], p: Point, who = 0, a = 0, b = 0, info?: string) {
    this.events.push({ type, x: p.x, y: p.y, who, a, b, info })
  }
  damage(t: Tank, n: number, owner: number, source: Point) {
    if (t.god || t.spawn > this.tick || !this.drivers.has(t.id)) return
    const shield = Math.min(t.shield, n)
    t.shield -= shield
    t.hp -= n - shield
    this.fx(shield ? (t.shield ? 'shield' : 'break') : 'hit', t, t.id, towards(t, source), owner)
    if (t.hp > 0) return
    const killer = this.tanks.find((o) => o.id === owner)
    if (killer && killer !== t) {
      killer.kills++
      gain(killer, t.lv * 50)
    }
    this.loot.push({ x: t.x, y: t.y, id: ++this.serial, kind: 0, value: t.lv * 20 })
    this.lootRev++
    this.fx('blast', t, t.id, 75)
    this.fx('kill', t, owner, t.id, 0, (killer?.name ?? '油桶') + '  ▸  ' + t.name)
    if (t.bot && this.tanks.length > 12) {
      this.remove(t)
      return
    }
    const fresh = tank(t.id, t.name, t.bot)
    Object.assign(t, fresh, { kills: t.kills, life: t.life + 1, view: t.view, unlimitedAmmo: t.unlimitedAmmo })
    this.spawn(t)
  }
  strike(b: Box, amount: number, owner: number) {
    if (b.kind === 'wall' || b.hp <= 0) return
    b.hp = Math.max(0, b.hp - amount)
    this.terrainRev++
    if (b.hp) return
    this.stale = true
    const p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
    if (b.kind === 'wood') this.fx('wood', p)
    else if (b.kind === 'barrel') this.blast(p, 148, 85, owner, true)
  }
  blast(p: Point, r: number, damage: number, owner: number, self = false) {
    this.fx('blast', p, owner, r)
    for (const t of [...this.tanks]) {
      if (!self && t.id === owner) continue
      if (dist(t, p) < r && this.ground.clear(p, t, 0, true)) this.damage(t, damage, owner, p)
    }
    for (const b of this.ground.grid.near(p, 0, 0, r)) {
      if (!b.hp || (b.kind !== 'barrel' && b.kind !== 'wood')) continue
      const c = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
      if (dist(p, c) < r && this.ground.clear(p, c, 0, true)) this.strike(b, damage, owner)
    }
  }
  pickup() {
    this.loot = this.loot.filter((l) => {
      const contenders = this.tanks
        .filter((t) => dist(t, l) < 34)
        .sort((a, b) => dist(a, l) - dist(b, l) || a.id - b.id)
      for (const t of contenders) {
        const d = this.drivers.get(t.id)!
        const replace = d.last.replace === l.id ? d.last.slot : -1
        if (collect(t, l, this.tick, replace)) {
          if (replace !== -1) d.last.replace = 0
          if (d.last.alt && l.kind >= 7 && t.slots[t.slot]?.kind === l.kind - 7) d.blocked = true
          this.fx('loot', l, t.id, l.kind)
          this.lootRev++
          return false
        }
      }
      return true
    })
    for (const d of this.drivers.values()) d.last.replace = 0
  }
  fire(t: Tank, kind: number, seq: number) {
    const now = this.tick,
      angle = t.aim
    t.reveal = now + 36
    t.spawn = 0
    this.fx('fire', t, t.id, angle, kind)
    if (kind === 0) {
      const end = advance(t, angle, 1600),
        dx = end.x - t.x,
        dy = end.y - t.y
      const { t: hit, box } = this.ground.ray(t, dx, dy, 4)
      const len = Math.min(1, hit)
      this.fx('laser', t, t.id, angle, len * 1600)
      for (const o of [...this.tanks])
        if (o !== t && circle(t, dx, dy, o, R + 5) < len) this.damage(o, 62, t.id, t)
      if (box) this.strike(box, 80, t.id)
    } else if (kind === 3) {
      const p = advance(t, t.angle, -44)
      const place = this.ground.free(p, 14) && this.ground.clear(t, p, 12) ? p : t
      this.zones.push({ x: place.x, y: place.y, owner: t.id, kind, start: now, end: now + HZ * 45 })
    } else if (kind === 6) {
      this.fx('flame', t, t.id, angle, 220)
      const inCone = (p: Point) => dist(t, p) < 220 && Math.abs(delta(angle, towards(t, p))) < 0.47
      for (const o of [...this.tanks])
        if (o !== t && inCone(o) && this.ground.clear(t, o)) this.damage(o, 12, t.id, t)
      for (const b of this.ground.grid.near(t, 0, 0, 220)) {
        const p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
        if (
          b.hp &&
          (b.kind === 'wood' || b.kind === 'barrel') &&
          inCone(p) &&
          this.ground.ray(t, p.x - t.x, p.y - t.y).box === b
        )
          this.strike(b, 12, t.id)
      }
    } else if (kind === 7) {
      this.fx('emp', t, t.id, 260)
      for (const o of this.tanks)
        if (o !== t && dist(t, o) <= 260 && this.ground.clear(t, o, 0, true)) o.jam = now + 54
    } else {
      for (const shot of volley(t, seq, kind, now)) {
        if (kind === 1) {
          const target = this.tanks
            .filter(
              (o) =>
                o !== t &&
                o.spawn <= now &&
                dist(t, o) < 950 &&
                Math.abs(delta(angle, towards(t, o))) < 0.85 &&
                this.ground.visible(t, o, now) &&
                this.ground.clear(t, o),
            )
            .sort((a, b) => dist(a, t) - dist(b, t))[0]
          shot.target = target?.id ?? 0
        }
        this.shots.push(shot)
        this.fired++
      }
    }
  }
  private advanceShot(s: Shot) {
    if (s.target) {
      const o = this.tanks.find((o) => o.id === s.target),
        owner = this.tanks.find((o) => o.id === s.owner)
      if (
        !o ||
        !owner ||
        o.spawn > this.tick ||
        !this.ground.visible(owner, o, this.tick) ||
        !this.ground.clear(s, o)
      )
        s.target = 0
      else {
        const a = Math.atan2(s.vy, s.vx),
          dir = a + clamp(delta(a, towards(s, o)), -0.135, 0.135)
        s.vx = Math.cos(dir) * 535
        s.vy = Math.sin(dir) * 535
      }
    }
    const dx = s.vx / HZ,
      dy = s.vy / HZ
    const wall = this.ground.ray(s, dx, dy, s.r)
    let hit = wall.t,
      victim: Tank | undefined
    for (const t of this.actors.near(s, dx, dy, R + s.r)) {
      if (t.id === s.owner || t.spawn > this.tick || !this.drivers.has(t.id)) continue
      const time = circle(s, dx, dy, t, R + s.r)
      if (time < hit) {
        hit = time
        victim = t
      }
    }
    const k = Math.min(1, hit)
    s.x += dx * k
    s.y += dy * k
    if (s.x < 0 || s.y < 0 || s.x > this.ground.field.size || s.y > this.ground.field.size) return false
    if (hit > 1 && s.end > this.tick) return true
    if (s.kind === 4)
      this.zones.push({ x: s.x, y: s.y, owner: s.owner, kind: 4, start: this.tick, end: this.tick + 85 })
    else if (s.kind === 2 || s.kind === 1) {
      this.blast(s, s.kind === 2 ? 105 : 82, s.kind === 2 ? 46 : 48, s.owner)
      if (s.kind === 2)
        for (let i = 0; i < 10; i++) {
          this.shots.push({
            ...s,
            id: s.id + '.' + i,
            kind: 8,
            r: 4,
            damage: 16,
            vx: 650 * Math.cos((i * Math.PI) / 5),
            vy: 650 * Math.sin((i * Math.PI) / 5),
            end: this.tick + 14,
          })
        }
    } else if (hit <= 1) {
      this.fx('spark', s, s.owner, Math.atan2(s.vy, s.vx))
      if (victim) this.damage(victim, s.damage, s.owner, s)
      else if (wall.box) this.strike(wall.box, s.damage, s.owner)
    }
    return false
  }
  private zonesStep() {
    this.zones = this.zones.filter((z) => {
      if (z.end <= this.tick) return false
      if (z.kind === 3) {
        if (
          this.tick >= z.start + 21 &&
          this.tanks.some(
            (o) =>
              o.id !== z.owner && o.spawn <= this.tick && dist(z, o) < 54 && this.ground.clear(z, o, 0, true),
          )
        ) {
          this.blast(z, 110, 80, z.owner)
          return false
        }
      } else {
        for (const t of this.tanks)
          if (dist(z, t) < 250 && t.spawn <= this.tick && this.ground.clear(z, t, 0, true)) {
            const a = towards(t, z),
              pull = Math.min(10, dist(z, t))
            this.ground.slide(t, pull * Math.cos(a), pull * Math.sin(a))
            if (dist(z, t) < 66 && this.tick % 9 === 0 && t.id !== z.owner) this.damage(t, 11, z.owner, z)
          }
        for (const s of this.shots)
          if (dist(s, z) < 250 && this.ground.clear(s, z, 0, true)) {
            const a = towards(s, z)
            s.vx = clamp(s.vx + Math.cos(a) * 95, -1500, 1500)
            s.vy = clamp(s.vy + Math.sin(a) * 95, -1500, 1500)
          }
      }
      return true
    })
  }
  step() {
    this.tick++
    if (this.tick >= this.until) this.change()
    if (this.stale) {
      this.paths = new Paths(this.ground)
      this.stale = false
    }
    const age = ROUND - this.until + this.tick
    if (age > 0 && age % (30 * HZ) === 0) this.refill()
    // 经验豆持续补充（每 2 秒 1 颗），其它成长补给每 3 秒补充
    if (age > 0 && age % (2 * HZ) === 0 && this.loot.length < 260) this.drop(0)
    if (age > 0 && age % (3 * HZ) === 0) {
      if (this.loot.length < 260) this.drop(random([1, 1, 2, 3, 4, 5, 6]))
      if (this.loot.filter((l) => l.kind >= 7).length < 22) this.drop(7 + Math.floor(Math.random() * 8))
    }
    for (const t of this.tanks) {
      for (let i = 0; i < 3; i++) {
        const s = t.slots[i]
        if (!s || !s.end) continue
        // Keep the pre-toggle time balance, even across map changes.
        if (t.unlimitedAmmo && s.end >= this.tick) s.end++
        else if (weapons[s.kind].mode === 'time' && s.end <= this.tick) t.slots[i] = null
      }
      if (age === 0) continue
      const d = this.drivers.get(t.id)!
      if (t.bot && (this.tick + t.id) % 5 === 0) {
        d.last = botInput(t, this.tanks, this.loot, this.shots, this.ground, this.paths, this.tick)
        d.blocked = false
      }
      if (!t.bot) {
        for (const m of d.pending) {
          // Preserve quick taps when input packets arrive in a burst.
          if (d.at === this.tick) {
            m.main ||= d.last.main
            if (m.slot === d.last.slot) {
              m.alt ||= d.last.alt
              m.replace ||= d.last.replace
            }
          }
          if (!m.alt) d.blocked = false
          else if (m.slot !== d.last.slot && d.last.alt) d.blocked = true
          d.last = m
          d.at = this.tick
        }
        d.pending = []
        if (this.tick - d.at > 10) d.last = { ...neutral(), seq: d.last.seq, slot: t.slot, aim: t.aim }
      }
      t.slot = d.last.slot
      t.aim = d.last.aim
      // 输入是“状态”而非位移指令：每个模拟 tick 按最新方向推进一次，天然按 30Hz 对齐
      this.ground.drive(t, d.last.dx, d.last.dy, this.tick)
    }
    if (age === 0) return
    this.pickup()
    for (const t of [...this.tanks]) {
      const d = this.drivers.get(t.id)
      if (!d || t.jam > this.tick) continue
      const m = d.last,
        seq = t.bot ? this.tick : d.at === this.tick ? m.seq : -this.tick
      if (m.main && this.tick >= t.next) {
        t.next = this.tick + Math.ceil(FIRE_TICKS / t.rate)
        this.fire(t, -1, seq)
      }
      const s = t.slots[t.slot]
      if (m.alt && !d.blocked && s && spend(t, s, this.tick)) {
        this.fire(t, s.kind, seq)
        if (!t.bot && !t.unlimitedAmmo && weapons[s.kind].mode !== 'time') d.blocked = true
      }
    }
    this.zonesStep()
    this.actors.cells.clear()
    for (const t of this.tanks) this.actors.insert(t)
    const pending = this.shots
    this.shots = []
    for (const s of pending) if (this.advanceShot(s)) this.shots.push(s)
  }
  // Shared serialization work once per snapshot. Filter observer-dependent positions separately.
  snapshot() {
    const events = this.events
    const rank = [...this.tanks].sort(
      (a, b) => b.kills - a.kills || b.lv - a.lv || b.xp - a.xp || a.id - b.id,
    )
    const board = rank.slice(0, 10).map(({ id, name, kills, lv, bot }) => ({ id, name, kills, lv, bot }))
    const bodies = this.tanks.map(
      ({ id, name, bot, life, x, y, angle, aim, hp, max, shield, lv, spawn, boost, jam }) => ({
        id,
        name,
        bot,
        life,
        x,
        y,
        angle,
        aim,
        hp,
        max,
        shield,
        lv,
        spawn,
        boost,
        jam,
      }),
    )
    const hidden = new Set(
      this.tanks.filter((t) => this.tick >= t.reveal && this.ground.on(t, 'grass')).map((t) => t.id),
    )
    const shots: Frame['shots'] = this.shots.map((s) => [
      s.id,
      s.owner,
      s.kind,
      Math.round(s.x),
      Math.round(s.y),
      Math.round(s.vx),
      Math.round(s.vy),
      s.r,
    ])
    const common = {
      epoch: this.epoch,
      tick: this.tick,
      until: this.until,
      next: this.next,
      board,
      people: this.people,
      bots: this.bots,
      zones: this.zones,
    }
    return (self: Tank, terrainRev = -1, lootRev = -1): Frame => ({
      ...common,
      self,
      ack: this.drivers.get(self.id)!.last.seq,
      field: terrainRev === this.terrainRev ? undefined : this.ground.field,
      loot: lootRev === this.lootRev ? undefined : this.loot,
      // The follow camera can shift inward near a wall. Include the full visible
      // rectangle plus one snapshot of travel, even when the tank is near a corner.
      shots:
        self.view === 2
          ? shots
          : shots.filter(
              (s) =>
                Math.abs(s[3] - clamp(self.x, 970, this.ground.field.size - 970)) < 1370 &&
                Math.abs(s[4] - clamp(self.y, 660, this.ground.field.size - 660)) < 1010,
            ),
      bodies: bodies.filter((t) => !hidden.has(t.id) || dist(t, self) < 165),
      events: events.filter((e) => {
        if (e.type === 'loot') return e.who === self.id
        if (e.type === 'kill') return true
        if (hidden.has(e.who) && dist(e, self) >= 165 && ['hit', 'shield', 'break'].includes(e.type))
          return false
        return self.view === 2 || e.type === 'laser' || dist(e, self) < 2300
      }),
    })
  }
}
