import assert from 'node:assert/strict'
import test from 'node:test'
import { Simulation } from '../api/rooms/Simulation'
import { collect, spend } from '../api/rooms/inventory'
import { neutral, weapons, HZ } from '../shared/model'

for (const [kind, w] of weapons.entries()) {
  test('held unlimited fire: ' + w.name, () => {
    const sim = new Simulation(0)
    const t = sim.add('admin', true)
    t.bot = false
    t.unlimitedAmmo = true
    t.god = true
    sim.loot = []
    const drop = { x: 0, y: 0, id: 99, kind: kind + 7, value: 1 }
    assert.ok(collect(t, drop, 0))
    const s = t.slots[0]
    if (w.mode === 'ammo') s.ammo = 1
    else s.end = 11
    const ticks = HZ * 13
    for (let seq = 1; seq <= ticks; seq++) {
      sim.input(t, { ...neutral(), seq, epoch: sim.epoch, life: t.life, alt: true })
      sim.step()
    }
    const shots = sim.events.filter((e) => e.type === 'fire' && e.who === t.id && e.b === kind)
    assert.equal(shots.length, Math.ceil(ticks / w.delay))
    assert.equal(t.slots[0], s)
    assert.ok(!collect(t, drop, sim.tick))
    t.unlimitedAmmo = false
    t.altNext = 0
    if (w.mode === 'ammo') {
      assert.equal(s.ammo, 1)
      assert.ok(spend(t, s, sim.tick))
      assert.equal(t.slots[0], null)
    } else {
      assert.equal(s.end - sim.tick, 11)
      if (w.mode === 'cool') assert.equal(spend(t, s, sim.tick), false)
      else {
        for (let i = 0; i < 11; i++) {
          sim.input(t, { ...neutral(), seq: ticks + i + 1, epoch: sim.epoch, life: t.life })
          sim.step()
        }
        assert.equal(t.slots[0], null)
      }
    }
  })
}
test('unlimited mode carries through rotation and respawn without changing the normal death penalty', () => {
  const sim = new Simulation(0),
    t = sim.add('admin', true)
  t.unlimitedAmmo = true
  collect(t, { x: 0, y: 0, id: 10, kind: 12, value: 1 }, 0)
  const s = t.slots[0]
  assert.ok(spend(t, s, 0))
  assert.equal(s.end, 0)
  sim.change()
  assert.equal(t.slots[0], s)
  assert.equal(t.unlimitedAmmo, true)
  t.spawn = 0
  sim.damage(t, 999, t.id, t)
  assert.equal(t.life, 2)
  assert.equal(t.unlimitedAmmo, true)
  assert.equal(t.slots[0], null)
})
