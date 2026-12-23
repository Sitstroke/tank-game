export const VERSION = 'steel-2.3.2'
export const HZ = 30,
  ROUND = HZ * 480,
  R = 21
// 主炮基础射击间隔（tick）：原 6 tick，射速 ×0.6 后为 10 tick（约 3 发/秒）
export const FIRE_TICKS = 10
export const weapons = [
  { name: '激光炮', mode: 'ammo', max: 3, delay: 17, tip: '穿透直线上的坦克，实体掩体截断光束' },
  { name: '追踪导弹', mode: 'ammo', max: 5, delay: 14, tip: '锁定前方可见目标，丢失后沿原方向飞行' },
  { name: '集束炸弹', mode: 'ammo', max: 3, delay: 22, tip: '飞行一段或碰撞后爆炸，向四周散射弹片' },
  { name: '地雷', mode: 'ammo', max: 5, delay: 16, tip: '在车后布雷，0.7 秒后敌车靠近引爆' },
  { name: '黑洞炮', mode: 'ammo', max: 2, delay: 25, tip: '制造引力场，牵引附近的战车与弹丸' },
  { name: '加特林', mode: 'time', max: 10, delay: 2, tip: '按住高速扫射，首次使用后持续计时' },
  { name: '火焰喷射器', mode: 'time', max: 8, delay: 3, tip: '持续灼烧近处扇形范围，切槽仍会计时' },
  {
    name: '电磁脉冲炮',
    mode: 'cool',
    max: 12,
    delay: 12,
    tip: '干扰周围敌军射击并减速，重复拾取减半剩余冷却',
  },
] as const
export const resources = ['经验', '维修', '护盾', '多发', '重弹', '攻速', '移速']
export const perks = [
  '+10 经验',
  '恢复 30 生命',
  '+50 护盾，上限 200',
  '+1 弹，最多 5 发',
  '威力和尺寸 +50%，最高 3 倍',
  '射速 +50%，最高 3 倍',
  '速度 +20%，最高 2 倍',
]
export type Point = { x: number; y: number }
export type Box = Point & {
  w: number
  h: number
  kind: 'wall' | 'wood' | 'barrel' | 'grass' | 'boost'
  hp: number
}
export type Field = { index: number; size: number; boxes: Box[] }
export type Loot = Point & { id: number; kind: number; value: number } // 0..6 growth, 7..14 weapons
export type Slot = { kind: number; ammo: number; end: number }
export type Input = {
  epoch: number
  life: number
  seq: number
  dx: number
  dy: number
  aim: number
  main: boolean
  alt: boolean
  slot: number
  replace: number
}
export const neutral = (): Input => ({
  epoch: 0,
  life: 0,
  seq: 0,
  dx: 0,
  dy: 0,
  aim: 0,
  main: false,
  alt: false,
  slot: 0,
  replace: 0,
})
export type Tank = Point & {
  id: number
  name: string
  bot: boolean
  life: number
  kills: number
  lv: number
  xp: number
  hp: number
  max: number
  shield: number
  multi: number
  size: number
  rate: number
  speed: number
  angle: number
  aim: number
  slots: (Slot | null)[]
  slot: number
  boost: number
  jam: number
  reveal: number
  spawn: number
  next: number
  altNext: number
  god: boolean
  unlimitedAmmo: boolean
  view: number
}
export function tank(id: number, name: string, bot = false): Tank {
  return {
    id,
    name,
    bot,
    life: 1,
    kills: 0,
    lv: 1,
    xp: 0,
    hp: 100,
    max: 100,
    shield: 0,
    multi: 1,
    size: 1,
    rate: 1,
    speed: 1,
    angle: 0,
    aim: 0,
    slots: [null, null, null],
    slot: 0,
    boost: 0,
    jam: 0,
    reveal: 0,
    spawn: 0,
    next: 0,
    altNext: 0,
    god: false,
    unlimitedAmmo: false,
    view: 1,
    x: 0,
    y: 0,
  }
}
export type Shot = Point & {
  id: string
  owner: number
  kind: number
  vx: number
  vy: number
  r: number
  damage: number
  end: number
  target: number
}
export type Zone = Point & { kind: number; owner: number; start: number; end: number }
export type Effect = Point & {
  type:
    | 'blast'
    | 'wood'
    | 'spark'
    | 'hit'
    | 'shield'
    | 'break'
    | 'fire'
    | 'laser'
    | 'flame'
    | 'emp'
    | 'loot'
    | 'kill'
  who: number
  a: number
  b: number
  info?: string
}
export type Body = Pick<
  Tank,
  | 'id'
  | 'name'
  | 'x'
  | 'y'
  | 'hp'
  | 'max'
  | 'shield'
  | 'aim'
  | 'angle'
  | 'life'
  | 'lv'
  | 'boost'
  | 'jam'
  | 'spawn'
  | 'bot'
>
export type Rank = Pick<Tank, 'id' | 'name' | 'kills' | 'lv' | 'bot'>
export type Frame = {
  epoch: number
  tick: number
  until: number
  next: number
  ack: number
  self: Tank
  people: number
  bots: number
  board: Rank[]
  bodies: Body[]
  shots: [string, number, number, number, number, number, number, number][]
  zones: Zone[]
  events: Effect[]
  field?: Field
  loot?: Loot[]
  roster?: Pick<Tank, 'id' | 'name'>[]
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const towards = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const delta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const advance = (p: Point, a: number, d: number) => ({
  x: p.x + Math.cos(a) * d,
  y: p.y + Math.sin(a) * d,
})
export function volley(t: Tank, seq: number, kind: number, now: number): Shot[] {
  const shots: Shot[] = [],
    count = kind === -1 ? t.multi : 1
  const speed = kind === -1 ? 900 + t.lv * 50 : kind === 1 ? 535 : kind === 5 ? 1150 : 710
  for (let i = 0; i < count; i++) {
    const a = t.aim + (i - (count - 1) / 2) * 0.15
    shots.push({
      x: t.x,
      y: t.y,
      id: [t.id, t.life, seq, kind, i].join('.'),
      owner: t.id,
      kind,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: kind === -1 ? 5 * t.size : kind === 5 ? 4 : 9,
      damage: kind === -1 ? (15 + 5 * t.lv) * t.size : kind === 5 ? 13 : 0,
      end: now + (kind === 2 ? 17 : kind === 4 ? 19 : kind === 1 ? 81 : 60),
      target: 0,
    })
  }
  return shots
}
export function remaining(s: Slot, now: number) {
  const w = weapons[s.kind]
  if (w.mode === 'ammo') return String(s.ammo)
  if (!s.end && w.mode === 'time') return w.max + 's'
  return now >= s.end ? '就绪' : Math.ceil((s.end - now) / HZ) + 's'
}
