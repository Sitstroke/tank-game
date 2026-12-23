import { Point, Box, Field, Tank, R, HZ, clamp, dist } from './model'
export const solid = (b: Box) => b.hp > 0 && b.kind !== 'boost' && b.kind !== 'grass'
export function inside(p: Point, b: Box, r = 0) {
  return p.x > b.x - r && p.x < b.x + b.w + r && p.y > b.y - r && p.y < b.y + b.h + r
}
// Normalized time of entry for a swept point and an expanded obstacle.
export function sweep(p: Point, dx: number, dy: number, b: Box, r = 0) {
  let lo = 0,
    hi = 1
  for (const axis of ['x', 'y'] as const) {
    const d = axis === 'x' ? dx : dy,
      l = b[axis] - r - p[axis],
      h = l + (axis === 'x' ? b.w : b.h) + 2 * r
    if (!d) {
      if (l > 0 || h < 0) return Infinity
      continue
    }
    lo = Math.max(lo, (d > 0 ? l : h) / d)
    hi = Math.min(hi, (d > 0 ? h : l) / d)
    if (lo > hi) return Infinity
  }
  return lo
}
export function circle(p: Point, dx: number, dy: number, q: Point, r: number) {
  const x = p.x - q.x,
    y = p.y - q.y,
    c = x * x + y * y - r * r
  if (c <= 0) return 0
  const a = dx * dx + dy * dy,
    b = x * dx + y * dy,
    det = b * b - a * c
  if (!a || b >= 0 || det < 0) return Infinity
  const hit = (-b - Math.sqrt(det)) / a
  return hit <= 1 ? hit : Infinity
}
export class Grid<T extends Point> {
  cells = new Map<number, T[]>()
  insert(o: T, w = 0, h = 0) {
    for (let x = o.x >> 7; x <= (o.x + w) >> 7; x++)
      for (let y = o.y >> 7; y <= (o.y + h) >> 7; y++) {
        const k = x * 128 + y
        if (!this.cells.has(k)) this.cells.set(k, [])
        this.cells.get(k)!.push(o)
      }
  }
  near(p: Point, dx = 0, dy = 0, r = 0) {
    const result: T[] = []
    const minX = (p.x + Math.min(0, dx) - r) >> 7,
      maxX = (p.x + Math.max(0, dx) + r) >> 7
    const minY = (p.y + Math.min(0, dy) - r) >> 7,
      maxY = (p.y + Math.max(0, dy) + r) >> 7
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++) {
        const list = this.cells.get(x * 128 + y)
        if (list) for (const o of list) if (!result.includes(o)) result.push(o)
      }
    return result
  }
}
export class Ground {
  grid = new Grid<Box>()
  constructor(public field: Field) {
    for (const b of field.boxes) this.grid.insert(b, b.w, b.h)
  }
  free(p: Point, r = R) {
    return (
      p.x >= r &&
      p.y >= r &&
      p.x <= this.field.size - r &&
      p.y <= this.field.size - r &&
      !this.grid.near(p, 0, 0, r).some((b) => solid(b) && inside(p, b, r))
    )
  }
  ray(p: Point, dx: number, dy: number, r = 0, concreteOnly = false) {
    let t = Infinity,
      box: Box | undefined
    for (const b of this.grid.near(p, dx, dy, r)) {
      if (!solid(b) || (concreteOnly && b.kind !== 'wall')) continue
      const time = sweep(p, dx, dy, b, r)
      if (time < t) {
        box = b
        t = time
      }
    }
    return { t, box }
  }
  clear(a: Point, b: Point, r = 0, wallOnly = false) {
    return !this.ray(a, b.x - a.x, b.y - a.y, r, wallOnly).box
  }
  on(p: Point, kind: Box['kind']) {
    return this.grid.near(p).some((b) => b.kind === kind && inside(p, b))
  }
  visible(observer: Point, t: Tank, now: number) {
    return dist(observer, t) < 165 || t.reveal > now || !this.on(t, 'grass')
  }
  slide(p: Point, dx: number, dy: number) {
    for (const axis of ['x', 'y'] as const) {
      const d = axis === 'x' ? dx : dy
      if (!d) continue
      let next = clamp(p[axis] + d, R, this.field.size - R)
      for (const b of this.grid.near(p, dx, dy, R)) {
        if (!solid(b)) continue
        const other = axis === 'x' ? 'y' : 'x'
        if (p[other] <= b[other] - R || p[other] >= b[other] + (axis === 'x' ? b.h : b.w) + R) continue
        const low = b[axis] - R,
          high = b[axis] + (axis === 'x' ? b.w : b.h) + R
        if (d > 0 && p[axis] <= low) next = Math.min(next, low)
        if (d < 0 && p[axis] >= high) next = Math.max(next, high)
      }
      p[axis] = next
    }
  }
  drive(t: Tank, dx: number, dy: number, tick: number) {
    if (this.on(t, 'boost')) t.boost = tick + 36
    const length = Math.hypot(dx, dy)
    if (!length) return
    t.angle = Math.atan2(dy, dx)
    const speed =
      (480 * t.speed * (t.boost > tick ? 1.35 : 1) * (t.jam > tick ? 0.44 : 1)) / Math.max(1, length) / HZ
    this.slide(t, dx * speed, dy * speed)
  }
}
