import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../api/rooms/Simulation'
import { FIRE_TICKS, neutral, volley } from '../shared/model'
import { collect } from '../api/rooms/inventory'

test('reset rejects old life commands and removes hazards from reset vehicles only', () => {
  const s = new Simulation(0),
    a = s.add('A', true),
    b = s.add('B', true)
  s.fire(a, -1, 1)
  s.fire(b, -1, 2)
  s.fire(b, 3, 3)
  const old = { ...neutral(), seq: 1, main: true, life: b.life, epoch: s.epoch }
  b.kills = 44
  s.resetCombatants(new Set([a.id]))
  s.input(b, old)
  assert.equal(s.drivers.get(b.id).pending.length, 0)
  assert.deepEqual(
    s.shots.map((o) => o.owner),
    [a.id],
  )
  assert.equal(s.zones.length, 0)
  assert.equal(b.life, 2)
  assert.equal(b.kills, 0)
})
test('wide camera includes distant shells but grass still hides positions', () => {
  const s = new Simulation(0),
    a = s.add('A', true),
    b = s.add('B', true)
  a.x = a.y = 60
  b.x = 1900
  b.y = 900
  s.shots = volley(b, 3, -1, 1)
  assert.equal(s.snapshot()(a).shots.length, 1)
  a.view = 2
  s.shots[0].x = 2490
  s.shots[0].y = 2490
  assert.equal(s.snapshot()(a).shots.length, 1)
  const grass = s.ground.field.boxes.find((o) => o.kind === 'grass')
  b.x = grass.x + 32
  b.y = grass.y + 32
  assert.ok(
    !s
      .snapshot()(a)
      .bodies.some((t) => t.id === b.id),
  )
  s.damage(a, 999, b.id, b)
  assert.equal(a.view, 2)
})
test('new base firing rate, attack pickups and expired timed slots on a map boundary', () => {
  const s = new Simulation(0),
    a = s.add('A', true)
  a.bot = false
  s.loot = []
  for (let i = 1; i <= 30; i++) {
    s.input(a, { ...neutral(), seq: i, epoch: s.epoch, life: a.life, main: true })
    s.step()
  }
  assert.equal(FIRE_TICKS, 10)
  assert.equal(s.fired, 3)
  collect(a, { x: 0, y: 0, kind: 12, value: 1, id: 1 }, 0)
  a.slots[0].end = s.until
  s.tick = s.until - 1
  s.step()
  assert.equal(a.slots[0], null)
})
