import { Client, Room } from 'colyseus.js'
import {
  Shot,
  Frame,
  Input,
  Loot,
  Effect,
  Point,
  VERSION,
  HZ,
  FIRE_TICKS,
  volley,
  neutral,
  weapons,
  resources,
  dist,
  clamp,
} from '../../shared/model'
import { Ground } from '../../shared/physics'
import { Scene } from './Scene'
import { Display } from './Display'
import { AudioBus } from './effects'

export type Settings = { quality: number; sound: boolean; shake: boolean }
export const audio = new AudioBus()
export const host =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV || location.port === '4173'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin)
type Guess = Shot & { seq: number; start: number; origin: Point }
export type Admin = { isAdmin: boolean; god: boolean; view: number; text: string; ok: boolean; seq: number }
export type Hud = {
  frame: Frame
  slot: number
  swap?: Loot
  notice: string
  kill: string
  hidden: boolean
  fps: number
  admin: Admin
}

export class GameEngine {
  private room?: Room
  private abort = new AbortController()
  private frame?: Frame
  private ground: Ground
  private received = 0
  private loot: Loot[] = []
  private scene: Scene
  private pending: Input[] = []
  private input = neutral()
  private keys = new Set<string>()
  private seq = 0
  private predicted: Guess[] = []
  private local = { x: 0, y: 0 }
  private correction = { x: 0, y: 0 }
  private lastFrame = 0
  private lastHud = 0
  private acc = 0
  private raf = 0
  private next = 0
  private alt = 0
  private tap = false
  private tapAlt = false
  private cursor?: Point
  private lastMove = { x: 0, y: 0 }
  private notice = ''
  private noticeTime = 0
  private kill = ''
  private killTime = 0
  private fps = 60
  private frames = 0
  private measuredAt = performance.now()
  private auto = 2
  private alive = true
  private swap?: Loot
  private admin: Admin = { isAdmin: false, god: false, view: 1, text: '', ok: true, seq: 0 }
  private stick = new Map<number, { label: string; el: HTMLElement }>()
  paused = false
  constructor(
    private root: HTMLElement,
    public options: Settings,
    private hud: (hud: Hud) => void,
    private fail: (message: string) => void,
  ) {}
  async start(name: string) {
    const display = new Display(this.root.querySelector('.battle')!)
    await display.init()
    if (!this.alive) {
      display.destroy()
      return
    }
    this.scene = new Scene(display, this.root.querySelector('.mini')!)
    const client = new Client(host.replace(/^http/, 'ws'))
    const room = await client.joinOrCreate('arena', { nickname: name, version: VERSION })
    if (!this.alive) {
      room.leave()
      return
    }
    this.room = room
    room.onMessage('frame', (m: Frame) => this.receive(m))
    room.onMessage(
      'admin',
      (m: {
        ok: boolean
        action: string
        text: string
        isAdmin: boolean
        god: boolean
        view: number
        slot?: number
      }) => {
        if (m.ok && m.action === 'weapon' && [0, 1, 2].includes(m.slot)) {
          this.select(m.slot)
          this.alt = 0
        }
        if (m.ok && m.action === 'ammo') this.alt = 0
        this.admin = {
          isAdmin: !!m.isAdmin,
          god: !!m.god,
          view: Number(m.view) || 1,
          text: String(m.text ?? ''),
          ok: !!m.ok,
          seq: this.admin.seq + 1,
        }
        this.lastHud = 0
      },
    )
    room.onLeave((code) => {
      if (this.alive) this.fail(code === 4000 ? '你已被管理员移出战场' : '与战场的连接已断开，请重新加入')
    })
    this.bind()
    room.send('ready')
    this.lastFrame = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }
  private feedback(e: Effect) {
    if (this.options.sound) audio.play(e, this.local)
    this.scene.effect(e, this.local, this.options.shake)
  }
  private notify(label: string) {
    this.notice = label
    this.noticeTime = performance.now() + 1550
  }
  private receive(f: Frame) {
    if (!this.alive) return
    const old = this.frame
    if (old && (f.epoch < old.epoch || f.tick <= old.tick)) return
    const me = f.self,
      now = performance.now(),
      changed = old?.epoch !== f.epoch
    if (changed || old?.self.life !== me.life) {
      this.pending = []
      this.predicted = []
      this.next = 0
      this.alt = 0
      this.stop()
      this.input.slot = me.slot
      this.input.aim = me.aim
      this.local = { x: me.x, y: me.y }
      this.correction.x = 0
      this.correction.y = 0
      this.swap = undefined
      this.kill = ''
      this.scene.snapCamera()
      if (old) this.notify(changed ? '新地图 · 战绩与背包已保留' : '战车已重生 · 强化已重置')
    }
    if (f.field) {
      this.ground = new Ground(f.field)
      this.scene.setField(f.field, f.epoch)
    }
    if (!this.ground) return
    if (f.until - f.tick <= 30 * HZ) this.scene.prepare(f.next)
    if (f.loot) this.loot = f.loot
    this.frame = f
    this.received = now
    this.pending = this.pending.filter((m) => m.seq > f.ack)
    const predicted = { ...me }
    this.pending.forEach((m, i) => this.ground.drive(predicted, m.dx, m.dy, f.tick + i + 1))
    const px = this.local.x,
      py = this.local.y
    this.local = { x: predicted.x, y: predicted.y }
    // 服务器纠偏量做平滑衰减，避免位置突然回弹造成卡顿
    const cx = px - this.local.x,
      cy = py - this.local.y
    if (Math.hypot(cx, cy) < 140) {
      this.correction.x = clamp(this.correction.x + cx, -90, 90)
      this.correction.y = clamp(this.correction.y + cy, -90, 90)
    }
    this.predicted = this.predicted.filter((s) => s.seq > f.ack)
    for (const e of f.events) {
      if (e.type === 'kill') {
        this.kill = e.info ?? ''
        this.killTime = now + 2150
        if (e.who === me.id && e.a !== me.id) this.notify('击毁敌车  +1')
      } else if (e.type === 'loot' && e.who === me.id)
        this.notify('已拾取 · ' + (resources[e.a] ?? weapons[e.a - 7]?.name))
      if ((e.type === 'fire' || e.type === 'laser' || e.type === 'flame') && e.who === me.id) continue
      if (e.type === 'loot' && e.who !== me.id) continue
      this.feedback(e)
    }
    this.swap = me.slots.includes(null)
      ? undefined
      : this.loot.find(
          (l) => l.kind >= 7 && dist(me, l) < 34 && !me.slots.some((s) => s?.kind === l.kind - 7),
        )
    this.scene.radar(f)
  }
  private predict(kind: number, seq: number, now: number) {
    const me = { ...this.frame.self, ...this.local, aim: this.input.aim }
    this.feedback({ type: 'fire', who: me.id, x: me.x, y: me.y, a: me.aim, b: kind })
    if (kind === 0 || kind === 6) {
      const ray =
        kind === 0
          ? Math.min(1, this.ground.ray(me, 1600 * Math.cos(me.aim), 1600 * Math.sin(me.aim), 4).t) * 1600
          : 220
      this.feedback({ type: kind === 0 ? 'laser' : 'flame', who: me.id, x: me.x, y: me.y, a: me.aim, b: ray })
    } else if (kind !== 3 && kind !== 7) {
      for (const s of volley(me, seq, kind, this.frame.tick)) {
        this.predicted.push({ ...s, origin: { x: s.x, y: s.y }, seq, start: now })
      }
    }
  }
  private send(now: number) {
    const f = this.frame,
      me = f.self
    const m = {
      ...this.input,
      life: me.life,
      epoch: f.epoch,
      seq: ++this.seq,
      main: this.input.main || this.tap,
      alt: this.input.alt || this.tapAlt,
    }
    if (this.keys.size) {
      const down = (...keys: string[]) => Number(keys.some((k) => this.keys.has(k)))
      m.dx = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
      m.dy = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
    }
    this.lastMove = { x: m.dx, y: m.dy }
    this.room.send('input', m)
    this.input.replace = 0
    this.tap = false
    this.tapAlt = false
    this.pending.push(m)
    if (this.pending.length > 14) this.pending.shift()
    const predicted: typeof me = { ...me, ...this.local }
    this.ground.drive(predicted, m.dx, m.dy, f.tick + this.pending.length)
    this.local = { x: predicted.x, y: predicted.y }
    if (me.jam > f.tick) return
    if (m.main && now >= this.next) {
      this.next = now + (1000 / HZ) * Math.ceil(FIRE_TICKS / me.rate) - 2
      this.predict(-1, m.seq, now)
    }
    const s = me.slots[m.slot]
    if (m.alt && s && !me.unlimitedAmmo && weapons[s.kind].mode !== 'time') this.input.alt = false
    if (m.alt && s && now >= this.alt) {
      const w = weapons[s.kind]
      if (!me.unlimitedAmmo && w.mode === 'cool' && s.end > f.tick) return
      this.alt = now + (1000 / HZ) * w.delay - 2
      this.predict(s.kind, m.seq, now)
    } else if (m.alt && !s) {
      this.input.alt = false
      this.notify('当前槽为空 · 拾取金色补给箱')
    }
  }
  private loop = (now: number) => {
    if (!this.alive) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = clamp(now - this.lastFrame, 1, 100)
    this.lastFrame = now
    if (!this.frame) return
    this.acc = Math.min(100, this.acc + dt)
    if ((this.tap || this.tapAlt) && this.acc < 1000 / HZ) this.acc = 1000 / HZ
    this.frames++
    if (now - this.measuredAt >= 700) {
      this.fps = (1000 * this.frames) / (now - this.measuredAt)
      this.measuredAt = now
      this.frames = 0
    }
    if (this.fps < 42) this.auto = 0
    else if (this.fps > 56) this.auto = 2
    else if (this.fps > 49 && this.auto === 0) this.auto = 1
    const decay = Math.exp(-dt / 80)
    this.correction.x *= decay
    this.correction.y *= decay
    if (Math.abs(this.correction.x) < 0.05) this.correction.x = 0
    if (Math.abs(this.correction.y) < 0.05) this.correction.y = 0
    const viewPos = { x: this.local.x + this.correction.x, y: this.local.y + this.correction.y }
    if (!this.paused && this.cursor) this.input.aim = this.scene.aim(this.cursor.x, this.cursor.y, viewPos)
    while (this.acc >= 1000 / HZ) {
      this.acc -= 1000 / HZ
      this.send(now)
    }
    const f = this.frame
    const ghosts = this.predicted.filter((s) => {
      const t = (now - s.start) / 1000
      if (t > 0.28) return false
      const ray = this.ground.ray(s.origin, s.vx * t, s.vy * t, s.r)
      if (ray.box) return false
      s.x = s.origin.x + s.vx * t
      s.y = s.origin.y + s.vy * t
      return true
    })
    const fractional = { ...f.self, ...this.local }
    this.ground.drive(fractional, this.lastMove.x, this.lastMove.y, f.tick)
    const k = (this.acc * HZ) / 1000
    const pos = {
      x: this.local.x + (fractional.x - this.local.x) * k + this.correction.x,
      y: this.local.y + (fractional.y - this.local.y) * k + this.correction.y,
    }
    this.scene.render(
      f,
      this.loot,
      pos,
      this.input.aim,
      ghosts,
      now - this.received,
      this.options.quality < 0 ? this.auto : this.options.quality,
    )
    if (now - this.lastHud > 75) {
      this.lastHud = now
      this.hud({
        frame: { ...f, field: this.ground.field },
        slot: this.input.slot,
        swap: this.swap,
        admin: this.admin,
        notice: this.noticeTime > now ? this.notice : '',
        kill: this.killTime > now ? this.kill : '',
        hidden: this.ground.on(f.self, 'grass') && f.self.reveal <= f.tick,
        fps: Math.round(this.fps),
      })
    }
  }
  select(slot: number) {
    if (this.input.slot === slot) return
    this.input.slot = slot
    this.input.alt = false
    this.tapAlt = false
    this.input.replace = 0
    this.lastHud = 0
  }
  replace() {
    if (this.swap) this.input.replace = this.swap.id
  }
  adminLogin(password: string) {
    this.room?.send('admin_login', { password })
  }
  adminAction(action: string, target?: number) {
    this.room?.send('admin_action', { action, target })
  }
  adminLogout() {
    this.room?.send('admin_logout')
  }
  private stop() {
    this.keys.clear()
    this.tap = this.tapAlt = false
    this.input = { ...neutral(), slot: this.input.slot, aim: this.input.aim }
    this.lastMove = { x: 0, y: 0 }
    for (const { el } of this.stick.values()) el.style.removeProperty('--stick')
    this.stick.clear()
  }
  suspend(pause: boolean) {
    this.paused = pause
    this.stop()
  }
  private bind() {
    const opt = { signal: this.abort.signal }
    const canvas = this.scene.display.canvas
    // 兼容输入法/非标准键盘：优先 e.code（物理键位），缺失时回退到 e.key
    const codeOf = (e: KeyboardEvent) => {
      if (/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Digit[123]|Space|KeyE)$/.test(e.code)) return e.code
      const k = e.key
      if (k === ' ' || k === 'Spacebar') return 'Space'
      if (k.length === 1) {
        const u = k.toUpperCase()
        if ('WASDE'.includes(u)) return 'Key' + u
        if ('123'.includes(u)) return 'Digit' + u
      }
      if (/^Arrow(Up|Down|Left|Right)$/.test(k)) return k
      return e.code
    }
    // 进入战斗后把焦点还给页面，避免按键落在残留的按钮/输入框上
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          this.paused ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.isComposing ||
          (e.target instanceof HTMLElement && e.target.closest('input,textarea,[contenteditable]'))
        )
          return
        const code = codeOf(e)
        if (['Digit1', 'Digit2', 'Digit3'].includes(code)) this.select(Number(code.at(-1)) - 1)
        if (code === 'KeyE' && !e.repeat) this.replace()
        if (code === 'Space' && !e.repeat) {
          e.preventDefault()
          this.tapAlt = this.input.alt = true
        }
        if (/^(Key[WASD]|Arrow)/.test(code)) {
          e.preventDefault()
          this.keys.add(code)
        }
      },
      opt,
    )
    window.addEventListener(
      'keyup',
      (e) => {
        const code = codeOf(e)
        this.keys.delete(code)
        if (code === 'Space') this.input.alt = false
      },
      opt,
    )
    window.addEventListener('blur', () => this.stop(), opt)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.stop()
      },
      opt,
    )
    this.root.addEventListener('contextmenu', (e) => e.preventDefault(), opt)
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.paused) this.select((this.input.slot + (e.deltaY > 0 ? 1 : 2)) % 3)
      },
      opt,
    )
    canvas.addEventListener(
      'mousedown',
      (e) => {
        if (this.paused) return
        this.cursor = { x: e.clientX, y: e.clientY }
        if (e.button === 0) this.input.main = this.tap = true
        if (e.button === 2) this.input.alt = this.tapAlt = true
      },
      opt,
    )
    window.addEventListener(
      'mouseup',
      (e) => {
        if (e.button === 0) this.input.main = false
        if (e.button === 2) this.input.alt = false
      },
      opt,
    )
    window.addEventListener(
      'mousemove',
      (e) => {
        if (!this.paused) this.cursor = { x: e.clientX, y: e.clientY }
      },
      opt,
    )
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        if (this.paused) return
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-stick]')
        if (!el) return
        e.preventDefault()
        el.setPointerCapture(e.pointerId)
        const label = el.dataset.stick!
        this.stick.set(e.pointerId, { label, el })
        if (label === 'alt') this.tapAlt = this.input.alt = true
        else this.move(e)
      },
      opt,
    )
    this.root.addEventListener('pointermove', (e) => this.move(e), opt)
    const release = (e: PointerEvent) => {
      const stick = this.stick.get(e.pointerId)
      if (!stick) return
      if (stick.label === 'move') this.input.dx = this.input.dy = 0
      else if (stick.label === 'aim') this.input.main = false
      else this.input.alt = false
      stick.el.style.removeProperty('--stick')
      this.stick.delete(e.pointerId)
    }
    for (const event of ['pointercancel', 'pointerup', 'lostpointercapture'])
      this.root.addEventListener(event, release, opt)
  }
  private move(e: PointerEvent) {
    const s = this.stick.get(e.pointerId)
    if (!s || s.label === 'alt') return
    const r = s.el.getBoundingClientRect(),
      radius = r.width * 0.35
    const x = e.clientX - r.x - r.width / 2,
      y = e.clientY - r.y - r.height / 2
    const d = Math.max(radius, Math.hypot(x, y))
    s.el.style.setProperty('--stick', 'translate(' + (x / d) * radius + 'px,' + (y / d) * radius + 'px)')
    if (s.label === 'move') {
      this.input.dx = x / d
      this.input.dy = y / d
    } else {
      this.cursor = undefined
      this.input.main = Math.hypot(x, y) > 8
      if (this.input.main) this.input.aim = Math.atan2(y, x)
    }
  }
  destroy() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    this.abort.abort()
    this.scene?.display.destroy()
    this.room?.leave()
  }
}
