// Local browser acceptance only. No test hooks or input commands in the release server.
import { arenas } from '../api/rooms/ArenaRoom'
import { ROUND } from '../shared/model'
import { collect } from '../api/rooms/inventory'
process.env.HOST = '127.0.0.1'
process.env.PORT = '3981'
await import('../api/server')
const seen = new Set<number>()
let first = 0
setInterval(() => {
  for (const s of arenas) {
    if (!first) {
      first = Date.now()
      s.order = [4, 5, 6, 7, 8, 0, 1, 2, 3]
      s.change(3)
    }
    for (const t of s.tanks) {
      if (t.bot) {
        t.spawn = Infinity
        continue
      }
      if (seen.has(t.id)) continue
      t.x = seen.size ? 1480 : 1040
      t.y = 1300
      t.shield = 200
      t.hp = t.max = 2000
      t.multi = 3
      t.reveal = s.tick + 5000
      for (const k of [7, 8, 12]) collect(t, { id: 0, kind: k, x: t.x, y: t.y, value: 1 }, s.tick)
      t.kills = 42
      t.lv = 4
      seen.add(t.id)
    }
    if (Date.now() - first > 6500 && s.until - s.tick > ROUND - 6000) s.until = s.tick + 46
  }
}, 80)
