import { Ground } from '../../shared/physics'
import { Point, Tank, Loot, Shot, Input, delta, dist, towards, neutral, weapons } from '../../shared/model'
// Walkable tile centers connected by full-width lanes. Rebuild after destruction.
export class Paths {
  nodes: Point[] = []
  links: number[][] = []
  constructor(private g: Ground) {
    for (let y = 32; y < g.field.size; y += 64)
      for (let x = 32; x < g.field.size; x += 64) {
        if (g.free({ x, y }, 24)) this.nodes.push({ x, y })
      }
    const at = new Map(this.nodes.map(({ x, y }, i) => [x + y * 4096, i]))
    this.links = this.nodes.map((p) =>
      [64, -64, 64 * 4096, -64 * 4096]
        .map((d) => at.get(p.x + p.y * 4096 + d))
        .filter((j): j is number => j !== undefined && g.clear(p, this.nodes[j], 22)),
    )
  }
  route(from: Point, to: Point) {
    if (this.g.clear(from, to, 22)) return to
    let first = -1,
      best = Infinity
    for (let i = 0; i < this.nodes.length; i++) {
      const p = this.nodes[i],
        d = (from.x - p.x) ** 2 + (from.y - p.y) ** 2
      if (d < best && this.g.clear(from, p, 20)) {
        best = d
        first = i
      }
    }
    if (first < 0) return to
    const queue = [first],
      prev = new Int16Array(this.nodes.length).fill(-1)
    prev[first] = first
    let end = first
    best = Infinity
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i],
        p = this.nodes[k],
        d = (to.x - p.x) ** 2 + (to.y - p.y) ** 2
      if (d < best) {
        best = d
        end = k
        if (d < 2304) break
      }
      for (const j of this.links[k])
        if (prev[j] < 0) {
          prev[j] = k
          queue.push(j)
        }
    }
    while (end !== first && !this.g.clear(from, this.nodes[end], 20)) end = prev[end]
    return this.nodes[end]
  }
}
export function botInput(
  t: Tank,
  all: Tank[],
  drops: Loot[],
  shots: Shot[],
  g: Ground,
  paths: Paths,
  tick: number,
): Input {
  const input = neutral()
  const foes = all
    .filter((o) => o !== t && o.spawn <= tick && g.visible(t, o, tick))
    .sort((a, b) => dist(t, a) - dist(t, b))
  const target = foes.find((o) => dist(t, o) < 800 && g.clear(t, o, 6))
  let goal: Point = target ?? foes[0] ?? { x: 1280, y: 1280 }
  let best = target ? 210 : 660
  for (const l of drops) {
    if (l.kind === 1 && t.hp === t.max) continue
    const d =
      dist(t, l) *
      (l.kind === 1 && t.hp < t.max * 0.6 ? 0.35 : l.kind >= 7 ? (t.slots.includes(null) ? 0.56 : 2) : 1)
    if (d < best) {
      best = d
      goal = l
    }
  }
  let a = towards(t, paths.route(t, goal))
  if (target && goal === target && dist(t, target) < 355) {
    a += (t.id % 2 ? 1 : -1) * (dist(t, target) < 185 ? 2.2 : 1.3)
  }
  for (const s of shots) {
    if (s.owner === t.id || dist(s, t) > 180) continue
    const dir = Math.atan2(s.vy, s.vx),
      diff = delta(dir, towards(s, t))
    if (Math.abs(diff) < 0.27) {
      a = dir + ((diff > 0 ? 1 : -1) * Math.PI) / 2
      break
    }
  }
  input.dx = Math.cos(a) * 0.56
  input.dy = Math.sin(a) * 0.56
  input.aim = target ? towards(t, target) + (Math.random() - 0.5) * 0.25 : a
  input.main = !!target && Math.random() < 0.76
  input.slot = t.slot
  if (target) {
    const available = t.slots.findIndex(
      (s) =>
        s &&
        (weapons[s.kind].mode !== 'cool' || s.end <= tick) &&
        dist(t, target) < [850, 750, 470, 255, 570, 680, 220, 245][s.kind],
    )
    if (available >= 0) {
      input.slot = available
      input.alt = true
    }
  }
  return input
}
