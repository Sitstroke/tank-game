import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../api/rooms/Simulation'
import { collect, gain, spend } from '../api/rooms/inventory'
import { Ground, circle, sweep } from '../shared/physics'
import { neutral, tank, volley, weapons, ROUND, Box, dist } from '../shared/model'
import { rotation, build } from '../shared/maps'
import { Paths } from '../api/rooms/BotManager'
function arena() {
  const s = new Simulation(0)
  const a = s.add('A', true),
    b = s.add('B', true)
  a.bot = false
  b.bot = false
  Object.assign(a, { x: 300, y: 300, spawn: 0 })
  Object.assign(b, { x: 500, y: 300, spawn: 0 })
  s.loot = []
  s.events = []
  return { s, a, b }
}
const box = (kind: Box['kind'], x = 400, y = 270): Box => ({
  kind,
  x,
  y,
  w: 60,
  h: 60,
  hp: kind === 'wood' ? 66 : 1,
})
const item = (kind: number) => ({ x: 0, y: 0, id: 88, value: 10, kind })
test('nine maps, three distinct families per triplet, navigation graph connected and safe spawns', () => {
  for (let n = 0; n < 10; n++) {
    const ids = rotation()
    assert.equal(new Set(ids).size, 9)
    for (let i = 0; i < 9; i += 3)
      assert.equal(new Set(ids.slice(i, i + 3).map((x) => Math.floor(x / 3))).size, 3)
  }
  for (let i = 0; i < 9; i++) {
    const s = new Simulation(i),
      p = s.paths
    const seen = new Set([0])
    for (const k of seen) for (const j of p.links[k]) seen.add(j)
    assert.equal(seen.size, p.nodes.length, 'disconnected map ' + i)
    s.add('pilot')
    assert.ok([...s.loot, ...s.tanks].every((o) => s.ground.free(o)))
    assert.ok(s.loot.length >= 85, 'dense loot ' + s.loot.length)
    assert.ok(s.loot.filter((l) => l.kind === 0).length >= 50, 'dense xp beans')
  }
})
test('growth caps and level threshold', () => {
  const t = tank(1, 'A')
  t.hp = 45
  collect(t, item(1), 10)
  assert.equal(t.hp, 75)
  for (let i = 0; i < 15; i++) for (let k = 2; k < 7; k++) collect(t, item(k), 10)
  assert.deepEqual([t.shield, t.multi, t.size, t.rate, t.speed], [200, 5, 3, 3, 2])
  gain(t, 310)
  assert.deepEqual([t.lv, t.xp, t.hp, t.max], [3, 10, 140, 140])
})
test('mixed slots, first-use clocks, cooldown halving, no replacement on full duplicate', () => {
  const t = tank(1, 'A')
  for (const k of [0, 5, 7]) assert.ok(collect(t, item(k + 7), 1))
  const [laser, gun, emp] = t.slots
  assert.equal(gun.end, 0)
  assert.equal(collect(t, item(7), 2, 2), false)
  spend(t, laser, 10)
  assert.equal(laser.ammo, 2)
  collect(t, item(7), 11)
  assert.equal(laser.ammo, 3)
  t.slot = 1
  spend(t, gun, 50)
  assert.equal(gun.end, 350)
  collect(t, item(12), 90)
  assert.equal(gun.end, 390)
  t.slot = 2
  spend(t, emp, 100)
  assert.equal(emp.end, 460)
  collect(t, item(14), 120)
  assert.equal(emp.end, 290)
  assert.equal(spend(t, emp, 289), false)
  assert.equal(spend(t, emp, 290), true)
  assert.equal(collect(t, item(9), 291), false)
  assert.ok(collect(t, item(9), 291, 0))
  assert.deepEqual(
    t.slots.map((s) => s.kind),
    [2, 5, 7],
  )
})
test('nearest eligible pilot wins and failed replacement is atomic', () => {
  const { s, a, b } = arena()
  for (const t of [a, b]) for (const k of [7, 8, 9]) collect(t, item(k), 0)
  b.x = a.x + 9
  s.loot = [{ ...item(10), x: a.x + 7, y: a.y }]
  for (const t of [a, b]) s.input(t, { ...neutral(), seq: 1, life: 1, epoch: s.epoch, replace: 88, slot: 2 })
  s.step()
  assert.equal(s.loot.length, 0)
  assert.equal(b.slots[2].kind, 3)
  assert.equal(a.slots[2].kind, 2)
})
test('late commands die with the old life, authorized shells persist, kills stay', () => {
  const { s, a, b } = arena()
  a.kills = 5
  a.multi = 3
  collect(a, item(8), 0)
  const cmd = { ...neutral(), main: true, seq: 1, life: 1, epoch: s.epoch }
  s.input(a, cmd)
  s.input(a, cmd)
  s.step()
  assert.equal(s.shots.length, 3)
  s.damage(a, 500, b.id, b)
  assert.equal(a.life, 2)
  assert.equal(a.multi, 1)
  assert.equal(a.kills, 5)
  assert.ok(a.slots.every((x) => !x))
  s.input(a, { ...cmd, seq: 2 })
  assert.equal(s.drivers.get(a.id).pending.length, 0)
  assert.equal(s.shots.length, 3)
  for (let i = 0; i < 7; i++) s.step()
  assert.ok(b.hp < 100)
  assert.equal(b.kills, 1)
})
test('automatic nine-map rotation drops transient effects and carries progression', () => {
  const s = new Simulation(),
    a = s.add('pilot')
  a.lv = 4
  a.kills = 12
  a.rate = 2
  collect(a, item(8), 0)
  collect(a, item(12), 0)
  collect(a, item(14), 0)
  const visited = new Set([s.ground.field.index])
  for (let i = 0; i < 8; i++) {
    s.tick = s.until - 1
    a.slots[1].end = s.tick + 62
    a.slots[2].end = s.tick + 80
    const old = { ...neutral(), main: true, epoch: s.epoch, life: 1, seq: 5 }
    s.fire(a, -1, 1)
    s.fire(a, 3, 1)
    s.step()
    s.input(a, old)
    assert.equal(s.drivers.get(a.id).pending.length, 0)
    assert.equal(s.shots.length + s.zones.length + s.events.length, 0)
    assert.equal(s.until - s.tick, ROUND)
    visited.add(s.ground.field.index)
    assert.deepEqual(
      [a.lv, a.kills, a.rate, a.slots[1].end - s.tick, a.slots[2].end - s.tick],
      [4, 12, 2, 61, 79],
    )
  }
  assert.equal(visited.size, 9)
})
test('human priority, excess bots retire only after kill and loot, empty rooms clear bots', () => {
  const s = new Simulation(),
    a = s.add('1')
  const baseLoot = s.loot.length
  const bots = s.tanks.filter((t) => t.bot)
  assert.equal(s.bots, 11)
  const b = s.add('2')
  assert.equal(s.tanks.length, 13)
  s.remove(b)
  bots[0].spawn = 0
  s.damage(bots[0], 500, a.id, a)
  assert.equal(s.bots, 11)
  assert.equal(bots[0].life, 2)
  const c = s.add('3')
  bots[0].spawn = 0
  s.damage(bots[0], 500, a.id, a)
  assert.equal(s.bots, 10)
  assert.equal(a.kills, 2)
  assert.equal(s.loot.length, baseLoot + 2)
  s.remove(c)
  s.remove(a)
  assert.equal(s.tanks.length, 0)
})
test('swept collision, concrete blocks laser, movement and blast; wood opens a path', () => {
  const { s, a, b } = arena(),
    wall = box('wall')
  s.ground = new Ground({ index: 0, size: 2560, boxes: [wall] })
  assert.equal(sweep(a, 400, 0, wall, 0), 0.25)
  assert.equal(circle(a, 400, 0, b, 20), 0.45)
  s.fire(a, 0, 1)
  assert.equal(b.hp, 100)
  s.blast(a, 320, 70, a.id)
  assert.equal(b.hp, 100)
  s.ground.slide(a, 300, 10)
  assert.equal(a.x, 379)
  assert.equal(a.y, 310)
  const wood = box('wood')
  s.ground = new Ground({ index: 0, size: 2560, boxes: [wood] })
  assert.ok(!s.ground.clear(a, b))
  s.strike(wood, 66, a.id)
  assert.ok(s.ground.clear(a, b))
  s.step()
  assert.ok(!s.stale)
  s.fire(a, 0, 2)
  assert.equal(b.hp, 38)
})
test('barrels damage once each, shield then health, no points for self', () => {
  const { s, a, b } = arena(),
    one = box('barrel'),
    two = box('barrel', 475)
  s.ground = new Ground({ index: 0, size: 2560, boxes: [one, two] })
  b.shield = 80
  s.strike(one, 1, a.id)
  s.strike(two, 2, a.id)
  assert.equal(s.events.filter((e) => e.type === 'blast').length, 2)
  assert.deepEqual([b.shield, b.hp], [0, 10])
  s.damage(a, 999, a.id, a)
  assert.equal(a.kills, 0)
})
test('visibility filters radar and lock, not blind hits; boosts refresh and cap', () => {
  const { s, a, b } = arena()
  s.ground = new Ground({ index: 0, size: 2560, boxes: [box('grass', 470), box('boost', 270)] })
  assert.equal(s.snapshot()(a).bodies.length, 1)
  s.fire(a, 1, 1)
  assert.equal(s.shots[0].target, 0)
  s.fire(a, 0, 2)
  assert.equal(b.hp, 38)
  s.fire(b, -1, 3)
  assert.equal(s.snapshot()(a).bodies.length, 2)
  s.fire(a, 1, 4)
  assert.equal(s.shots.at(-1).target, b.id)
  s.ground.drive(a, 0, 0, 1)
  s.ground.drive(a, 0, 0, 2)
  assert.equal(a.boost, 38)
})
test('weapon use through authoritative input, no automatic secondary after switching', () => {
  for (let i = 0; i < weapons.length; i++) {
    const { s, a, b } = arena()
    collect(a, item(7 + i), 0)
    s.input(a, { ...neutral(), seq: 1, alt: true, life: 1, epoch: s.epoch })
    s.step()
    const w = weapons[i]
    if (w.mode === 'ammo') assert.equal(a.slots[0].ammo, w.max - 1)
    else assert.equal(a.slots[0].end, 1 + 30 * w.max)
    if (i === 0) assert.equal(b.hp, 38)
    if (i === 1) assert.equal(s.shots[0].target, b.id)
    if (i === 2) {
      for (let j = 0; j < 7; j++) s.step()
      assert.ok(s.shots.some((p) => p.kind === 8))
    }
    if (i === 3) {
      assert.equal(s.zones.length, 1)
      b.x = s.zones[0].x
      for (let j = 0; j < 21; j++) s.step()
      assert.equal(b.hp, 20)
    }
    if (i === 4) {
      for (let j = 0; j < 10; j++) s.step()
      assert.ok(s.zones.length && b.x < 500)
    }
    if (i === 5) assert.equal(s.shots[0].damage, 13)
    if (i === 6) assert.equal(b.hp, 88)
    if (i === 7) assert.ok(b.jam > s.tick)
  }
  const { s, a } = arena()
  collect(a, item(12), 0)
  collect(a, item(7), 0)
  for (let i = 1; i < 7; i++) {
    s.input(a, { ...neutral(), seq: i, alt: true, slot: i > 1 ? 1 : 0, life: 1, epoch: s.epoch })
    s.step()
  }
  assert.equal(a.slots[1].ammo, 3)
})
test('30/60/120Hz input replay has the same movement and fire outcome', () => {
  const replay = (fps: number) => {
    const { s, a, b } = arena()
    b.y = 460
    a.multi = 3
    for (let i = 0; i < fps; i++) {
      if (i % (fps / 30)) continue
      s.input(a, { ...neutral(), seq: s.tick + 1, epoch: s.epoch, life: 1, dy: 0.5, main: true })
      s.step()
    }
    return [a.x, a.y, s.events.filter((e) => e.type === 'fire').length, b.hp, a.kills]
  }
  assert.deepEqual(replay(30), replay(60))
  assert.deepEqual(replay(60), replay(120))
})
test('all pellets have unique ids, paths can detour', () => {
  const { a, b } = arena()
  a.multi = 5
  assert.equal(new Set(volley(a, 6, -1, 0).map((s) => s.id)).size, 5)
  const g = new Ground(build(0))
  g.grid.insert(box('wall'), 60, 60)
  const nav = new Paths(g),
    dest = nav.route(a, b)
  assert.ok(dist(dest, b) > 0 && g.clear(a, dest, 20))
})
