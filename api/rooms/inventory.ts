import { Tank, Loot, Slot, HZ, weapons } from '../../shared/model'
export function gain(t: Tank, xp: number) {
  t.xp += xp
  while (t.xp >= t.lv * 100) {
    t.xp -= t.lv * 100
    t.lv++
    t.max += 20
    t.hp = t.max
  }
}
export function collect(t: Tank, l: Loot, now: number, replace = -1) {
  switch (l.kind) {
    case 0:
      gain(t, l.value)
      return true
    case 1:
      if (t.hp >= t.max) return false
      t.hp = Math.min(t.max, t.hp + 30)
      return true
    case 2:
      if (t.shield >= 200) return false
      t.shield = Math.min(200, t.shield + 50)
      return true
    case 3:
      if (t.multi >= 5) return false
      t.multi++
      return true
    case 4:
      if (t.size >= 3) return false
      t.size += 0.5
      return true
    case 5:
      if (t.rate >= 3) return false
      t.rate += 0.5
      return true
    case 6:
      if (t.speed >= 2) return false
      t.speed = Math.min(2, t.speed + 0.2)
      return true
  }
  const kind = l.kind - 7,
    w = weapons[kind],
    existing = t.slots.find((s) => s?.kind === kind)
  if (existing) {
    if (t.unlimitedAmmo) return false
    if (w.mode === 'ammo' && existing.ammo < w.max) existing.ammo = w.max
    else if (w.mode === 'time' && existing.end && existing.end < now + w.max * HZ)
      existing.end = now + w.max * HZ
    else if (w.mode === 'cool' && existing.end > now)
      existing.end = now + Math.floor((existing.end - now) / 2)
    else return false
    return true
  }
  const free = t.slots.indexOf(null),
    i = free < 0 ? replace : free
  if (!w || i < 0 || i > 2) return false
  t.slots[i] = { kind, ammo: w.max, end: 0 }
  return true
}
export function spend(t: Tank, s: Slot, now: number) {
  if (now < t.altNext) return false
  const w = weapons[s.kind]
  if (t.unlimitedAmmo) {
    // Keep the weapon's firing cadence, but bypass ammo, duration and the EMP recharge.
    t.altNext = now + w.delay
    return true
  }
  if (w.mode === 'cool') {
    if (s.end > now) return false
    s.end = now + w.max * HZ
  } else if (w.mode === 'time') {
    if (!s.end) s.end = now + w.max * HZ
    if (s.end <= now) return false
  } else if (--s.ammo === 0) t.slots[t.slot] = null
  t.altNext = now + w.delay
  return true
}
