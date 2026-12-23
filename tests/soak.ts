import { Simulation } from '../api/rooms/Simulation'
import { ROUND } from '../shared/model'
import assert from 'node:assert/strict'
const s = new Simulation()
const human = s.add('长测')
const visited = new Set<number>()
for (let i = 0; i < 9; i++) {
  const map = s.ground.field.index
  visited.add(map)
  const start = performance.now()
  let peak = 0
  for (let j = 0; j < ROUND; j++) {
    s.step()
    if (s.tick % 2 === 0) {
      s.snapshot()(human, s.terrainRev, s.lootRev)
      s.events = []
    }
    peak = Math.max(peak, s.shots.length)
  }
  assert.equal(s.shots.length + s.zones.length + s.events.length, 0)
  assert.equal(s.tanks.length, 12)
  assert.equal(s.drivers.size, 12)
  global.gc?.()
  console.log(
    'map',
    map,
    'ms/tick',
    ((performance.now() - start) / ROUND).toFixed(3),
    'peak',
    peak,
    'heap MiB',
    (process.memoryUsage().heapUsed / 1048576).toFixed(1),
  )
}
assert.equal(visited.size, 9)
