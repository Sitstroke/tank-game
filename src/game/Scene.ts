import {
  Frame,
  Field,
  Loot,
  Body,
  Shot,
  Point,
  Effect,
  dist,
  delta,
  advance,
  clamp,
} from '../../shared/model'
import { Ground } from '../../shared/physics'
import {
  Art,
  paint,
  rect,
  line,
  disk,
  ink,
  red,
  blue,
  gold,
  chassis,
  turret,
  obstacle,
  pickup,
  groundTile,
  bean,
  BEAN_COLORS,
} from './art'
import { Display } from './Display'
import { effectArt, projectile } from './effects'

type Pose = Point & { angle: number; aim: number; travel: number; life: number; mark: Point }
type Spark = Effect & { start: number; duration: number }
export class Scene {
  private cache = new Map<string, Art>()
  private poses = new Map<number, Pose>()
  private shots = new Map<string, Point>()
  private flashes = new Map<number, number>()
  private particles: Spark[] = []
  private marks: (Point & { time: number; a: number })[] = []
  private ground: Ground
  private tile: Art
  private cam = { x: 0, y: 0 }
  private camReady = false
  snapCamera() {
    this.camReady = false
    this.shake = 0
  }
  private zoom = 1
  private shake = 0
  private previous = 0
  private mapId = -1
  private preview?: { index: number; tile: Art }
  constructor(
    public display: Display,
    private mini: HTMLCanvasElement,
  ) {}
  private art(k: string, build: () => Art = () => effectArt(k)) {
    if (!this.cache.has(k)) this.cache.set(k, build())
    return this.cache.get(k)!
  }
  prepare(index: number) {
    if (this.preview?.index !== index) this.preview = { index, tile: groundTile(index) }
  }
  setField(field: Field, epoch: number) {
    this.ground = new Ground(field)
    if (this.mapId === epoch) return
    this.mapId = epoch
    this.poses.clear()
    this.shots.clear()
    this.flashes.clear()
    this.camReady = false
    this.marks = []
    this.particles = []
    this.shake = 0
    if (this.tile) this.display.drop(this.tile)
    this.tile = this.preview?.index === field.index ? this.preview.tile : groundTile(field.index)
    this.preview = undefined
    for (const [k, art] of this.cache)
      if (k.startsWith('ob:') || k.startsWith('label:')) {
        this.display.drop(art)
        this.cache.delete(k)
      }
  }
  effect(e: Effect, me: Point, shake: boolean) {
    const now = performance.now()
    if (e.type === 'kill' || e.type === 'loot') return
    if (e.type === 'fire') this.flashes.set(e.who, now)
    if (shake && dist(e, me) < 240)
      this.shake = Math.max(
        this.shake,
        e.type === 'blast' ? 6 : e.type === 'hit' ? 3 : e.type === 'fire' ? 1.2 : 0,
      )
    const duration =
      e.type === 'blast'
        ? 335
        : e.type === 'emp'
          ? 400
          : e.type === 'break'
            ? 315
            : e.type === 'wood'
              ? 380
              : e.type === 'fire'
                ? 94
                : 158
    this.particles.push({ ...e, start: now, duration })
    if (this.particles.length > 270) this.particles.shift()
  }
  aim(x: number, y: number, self: Point) {
    return Math.atan2(
      y - this.display.height / 2 - (self.y - this.cam.y) * this.zoom,
      x - this.display.width / 2 - (self.x - this.cam.x) * this.zoom,
    )
  }
  private put(art: Art, p: Point, w: number, h: number, a = 0, alpha = 1) {
    this.display.put(
      art,
      this.display.width / 2 + (p.x - this.cam.x) * this.zoom,
      this.display.height / 2 + (p.y - this.cam.y) * this.zoom,
      w * this.zoom,
      h * this.zoom,
      a,
      alpha,
    )
  }
  private draw(key: string, p: Point, w: number, h = w, a = 0, alpha = 1) {
    this.put(this.art(key), p, w, h, a, alpha)
  }
  private seen(p: Point, r = 90) {
    return (
      Math.abs(p.x - this.cam.x) < this.display.width / 2 / this.zoom + r &&
      Math.abs(p.y - this.cam.y) < this.display.height / 2 / this.zoom + r
    )
  }
  private vehicle(t: Body, me: boolean, now: number, tick: number, smooth: number, q: number) {
    let pose = this.poses.get(t.id)
    if (!pose || t.life !== pose.life || dist(t, pose) > 250) {
      pose = { x: t.x, y: t.y, aim: t.aim, angle: t.angle, life: t.life, travel: 0, mark: { x: t.x, y: t.y } }
      this.poses.set(t.id, pose)
    }
    const f = me ? 1 : smooth
    pose.travel += dist(pose, t) * f
    if (me) {
      // 自己的位置已是本地预测+插值结果，直接使用，避免二次平滑带来延迟感
      pose.x = t.x
      pose.y = t.y
      pose.angle = t.angle
      pose.aim = t.aim
    } else {
      pose.x += (t.x - pose.x) * f
      pose.y += (t.y - pose.y) * f
      pose.angle += delta(pose.angle, t.angle) * Math.min(1, smooth * 1.6)
      pose.aim += delta(pose.aim, t.aim) * smooth
    }
    if (!this.seen(pose, 112)) return
    if (q && dist(pose, pose.mark) > 9) {
      this.marks.push({ x: pose.x, y: pose.y, time: now, a: pose.angle })
      pose.mark = { x: pose.x, y: pose.y }
    }
    const pos = { x: pose.x, y: pose.y }
    const flash = clamp(1 - (now - (this.flashes.get(t.id) ?? -500)) / 115, 0, 1)
    const hidden = this.ground.on(t, 'grass')
    if (t.shield > 0) this.draw('guard', pos, 94, 94, now / 550)
    if (t.spawn > tick) this.draw('spawn', pos, 88, 88, -now / 370)
    if (t.boost > tick) this.draw('fire', advance(pos, pose.angle, -31), 38, 25, pose.angle, 0.75)
    if (t.jam > tick) this.draw('emp', pos, 84, 84, now / 90)
    if (q) this.draw('shadow', { x: pos.x + 2, y: pos.y + 6 }, 66, 53, pose.angle, 0.22)
    const frame = Math.floor(pose.travel / 2) % 3
    this.put(
      this.art('base' + me + frame, () => paint(64, 52, (c) => chassis(c, me, frame))),
      pos,
      64,
      52,
      pose.angle,
      hidden ? 0.78 : 1,
    )
    this.put(
      this.art('turret' + me, () => paint(92, 38, (c) => turret(c, me))),
      advance(pos, pose.aim, -flash * 4),
      92,
      38,
      pose.aim,
    )
    if (me) this.draw('pointer', { x: pos.x, y: pos.y + 48 }, 22, 22)
    const label = 'label:' + t.name
    const size = Math.max(1, 0.74 / this.zoom)
    const name = this.art(label, () =>
      paint(142, 23, (c) => {
        c.font = 'bold 15px "Microsoft YaHei",sans-serif'
        c.fillStyle = ink
        c.strokeStyle = '#ffffffc9'
        c.lineWidth = 3
        c.textAlign = 'center'
        c.strokeText(t.name, 0, 6, 138)
        c.fillText(t.name, 0, 6, 138)
      }),
    )
    const bar = { x: pos.x, y: pos.y - 41 - 3 * size }
    this.put(name, { x: pos.x, y: bar.y - 15 * size }, 142 * size, 23 * size)
    this.draw('hp', bar, 68, 8)
    const hp = 62 * clamp(t.hp / t.max, 0, 1)
    this.draw(me ? blue : red, { x: bar.x - 31 + hp / 2, y: bar.y }, hp, 4.8)
    if (t.shield)
      this.draw('#46dbff', { x: bar.x - 31 + (31 * t.shield) / 200, y: bar.y + 4 }, (62 * t.shield) / 200, 2)
  }
  private fx(e: Spark, now: number, q: number) {
    const u = (now - e.start) / e.duration,
      fade = 1 - u
    if (!this.seen(e, e.type === 'laser' ? 1700 : 295)) return
    switch (e.type) {
      case 'blast': {
        const d = e.a * (0.65 + 1.5 * u)
        if (q) this.draw('smoke', { x: e.x + 4, y: e.y - 25 * u }, d, d, 0, fade * 0.37)
        this.draw('blast', e, d, d, u, fade)
        if (!q) return
        break
      }
      case 'wood':
        break
      case 'fire':
        this.draw('fire', advance(e, e.a, 48), 68 * fade, 50 * fade, e.a, fade)
        return
      case 'laser':
      case 'flame':
        this.draw(e.type, advance(e, e.a, e.b / 2), e.b, e.type === 'flame' ? e.b : 24, e.a, fade)
        return
      case 'emp':
        this.draw('emp', e, e.a * 2 * Math.sqrt(u), e.a * 2 * Math.sqrt(u), u, fade)
        return
      case 'hit':
      case 'shield':
        this.draw(e.type, e, 88, 88, e.a, fade)
        return
      case 'break':
        this.draw('break', e, 86 + u * 60, 86 + u * 60, u, fade)
        return
      case 'spark':
        this.draw('spark', e, 42, 42, u, fade)
        return
    }
    for (let i = 0; i < q * 4; i++) {
      const a = i * 2.4 + e.x,
        p = advance(e, a, 10 + u * (43 + 16 * (i % 3)))
      this.draw(e.type === 'wood' ? 'fragment' : gold, p, 10, 6, a + u * 4, fade)
    }
  }
  private drawShot(
    id: string,
    kind: number,
    owner: number,
    p: Point,
    vx: number,
    vy: number,
    r: number,
    me: number,
    f: number,
  ) {
    if (!this.seen(p)) return
    const prev = this.shots.get(id) ?? { ...p }
    prev.x += (p.x - prev.x) * f
    prev.y += (p.y - prev.y) * f
    this.shots.set(id, prev)
    const color = kind === 4 ? '#6c38bb' : kind === 1 || kind === 2 ? '#ff8e17' : owner === me ? blue : red
    this.put(
      this.art('bullet' + color, () => paint(56, 16, (c) => projectile(c, color))),
      prev,
      r * 9,
      r * 2.7,
      Math.atan2(vy, vx),
    )
  }
  render(frame: Frame, loot: Loot[], local: Point, aim: number, ghosts: Shot[], age: number, q: number) {
    const now = performance.now(),
      dt = clamp(now - this.previous, 1, 95)
    this.previous = now
    const smooth = 1 - Math.exp(-dt / 49),
      me = frame.self
    const d = this.display
    d.resize(q)
    d.begin()
    const view = me.view === 2 ? 2 : 1
    // 全局视野扩大为 1.5 倍（zoom 除以 1.5）；管理员可再开 2× 视野
    this.zoom = d.scale / (1.5 * view)
    const limit = this.ground.field.size
    const halfX = d.width / 2 / this.zoom,
      halfY = d.height / 2 / this.zoom
    // Leave enough room near the perimeter for touch controls and labels.
    const edgeX = Math.min(halfX * 0.67, Math.max(155, 225 / this.zoom))
    const edgeY = Math.min(halfY * 0.72, Math.max(140, 155 / this.zoom))
    const follow = (p: number, half: number, edge: number) =>
      half * 2 >= limit ? limit / 2 : clamp(p, half - edge, limit - half + edge)
    const tx = follow(local.x, halfX, edgeX),
      ty = follow(local.y, halfY, edgeY)
    if (!this.camReady) {
      this.cam.x = tx
      this.cam.y = ty
      this.camReady = true
    } else {
      const ck = 1 - Math.exp(-dt / 70)
      this.cam.x += (tx - this.cam.x) * ck
      this.cam.y += (ty - this.cam.y) * ck
    }
    this.cam.x += this.shake * (Math.random() - 0.5)
    this.cam.y += this.shake * (Math.random() - 0.5)
    this.shake *= Math.exp(-dt / 55)
    for (let x = 256; x < limit; x += 512)
      for (let y = 256; y < limit; y += 512)
        if (this.seen({ x, y }, 256)) this.put(this.tile, { x, y }, 512.5, 512.5)
    for (const x of [0, limit]) {
      const offset = x === 0 ? -24 : 24
      for (let i = 32; i < limit; i += 64) {
        if (this.seen({ x, y: i }, 50)) this.draw('#b9c8c3', { x: x + offset, y: i }, 13, 34, 0.52)
        if (this.seen({ x: i, y: x }, 50)) this.draw('#b9c8c3', { x: i, y: x + offset }, 34, 13, 0.52)
      }
      this.draw('#627e7a', { x, y: limit / 2 }, 9, limit)
      this.draw('#627e7a', { x: limit / 2, y: x }, limit, 9)
    }
    this.marks = this.marks.filter((m) => now - m.time < 990).slice(-320)
    if (q) for (const m of this.marks) this.draw('mark', m, 45, 60, m.a, (1 - (now - m.time) / 990) * 0.23)
    for (const b of this.ground.field.boxes) {
      const p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
      if (b.hp <= 0 || !this.seen(p, Math.max(b.w, b.h))) continue
      if (q && b.kind !== 'boost' && b.kind !== 'grass')
        this.draw('shadow', { x: p.x + 2, y: p.y + 9 }, b.w * 1.1, b.h * 1.1, 0, 0.25)
      const key = ['ob', b.kind, b.w, b.h, b.hp < 32 ? 2 : b.hp < 66 ? 1 : 0].join(':')
      this.put(
        this.art(key, () => paint(b.w + 22, b.h + 22, (c) => obstacle(c, b), 1.5)),
        p,
        b.w + 22,
        b.h + 22,
      )
    }
    for (const l of loot)
      if (this.seen(l)) {
        if (l.kind === 0) {
          // 经验彩豆：颜色由掉落 id 固定，避免同步刷新时闪色
          const bi = Math.abs(l.id) % BEAN_COLORS.length
          this.put(
            this.art('bean' + bi, () => paint(40, 40, (c) => bean(c, BEAN_COLORS[bi]))),
            l,
            40,
            40,
          )
          continue
        }
        const w = l.kind >= 7
        if (w && q) this.draw('fire', l, 92, 92, 0, 0.5 + 0.12 * Math.sin(now / 240))
        this.put(
          this.art('item' + l.kind, () => paint(66, 66, (c) => pickup(c, l.kind))),
          l,
          66,
          66,
        )
      }
    for (const z of frame.zones) {
      if (z.kind === 4) this.draw('vortex', z, 500, 500, -now / 210)
      else {
        this.draw('mine', z, 30, 30, 0, frame.tick < z.start + 21 ? 0.55 : 1)
        if (frame.tick >= z.start + 21) this.draw('hit', z, 52, 52, now / 135)
      }
    }
    for (const t of frame.bodies) if (t.id !== me.id) this.vehicle(t, false, now, frame.tick, smooth, q)
    this.vehicle({ ...me, ...local, aim }, true, now, frame.tick, smooth, q)
    for (const id of this.poses.keys())
      if (!frame.bodies.some((t) => t.id === id)) {
        this.poses.delete(id)
        this.flashes.delete(id)
      }
    if (this.cache.size > 150)
      for (const [k, art] of this.cache)
        if (k.startsWith('label:') && !frame.bodies.some((t) => 'label:' + t.name === k)) {
          d.drop(art)
          this.cache.delete(k)
        }
    this.particles = this.particles.filter((e) => now - e.start < e.duration)
    for (const e of this.particles) this.fx(e, now, this.particles.length > 40 ? 0 : q)
    const active = new Set<string>()
    for (const [id, owner, kind, x, y, vx, vy, r] of frame.shots) {
      active.add(id)
      const time = Math.min(0.075, age / 1000)
      if (!this.seen({ x, y }, 200)) continue
      const step = this.ground.ray({ x, y }, vx * time, vy * time, r)
      const t = Math.min(1, step.t) * time
      this.drawShot(
        id,
        kind,
        owner,
        { x: x + vx * t, y: y + vy * t },
        vx,
        vy,
        r,
        me.id,
        Math.min(1, smooth * 2.5),
      )
    }
    for (const s of ghosts) {
      active.add(s.id)
      this.drawShot(s.id, s.kind, s.owner, s, s.vx, s.vy, s.r, me.id, 1)
    }
    for (const id of this.shots.keys()) if (!active.has(id)) this.shots.delete(id)
    d.finish()
  }
  radar(frame: Frame) {
    const c = this.mini.getContext('2d')!,
      s = 220 / this.ground.field.size
    c.clearRect(0, 0, 220, 220)
    for (let i = 1; i < 5; i++) {
      line(c, [44 * i, 0, 44 * i, 220], '#ffffff25', 1.6)
      line(c, [0, 44 * i, 220, 44 * i], '#ffffff25', 1.6)
    }
    for (const b of this.ground.field.boxes)
      if (b.hp > 0) rect(c, b.x * s, b.y * s, b.w * s, b.h * s, 1, b.kind === 'grass' ? '#69ba86' : '#8aa1ac')
    for (const t of frame.bodies)
      if (t.id !== frame.self.id) disk(c, t.x * s, t.y * s, 5, t.id === frame.board[0]?.id ? gold : red)
    const m = frame.self
    disk(c, m.x * s, m.y * s, 29, '#4da3ff33', '#5ebcff', 2)
    c.save()
    c.translate(m.x * s, m.y * s)
    c.rotate(m.aim)
    line(c, [-7, -7, 10, 0, -7, 7, -3, 0, -7, -7], 'white', 3)
    c.fillStyle = 'white'
    c.fill()
    c.restore()
  }
}
