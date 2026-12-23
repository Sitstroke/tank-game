import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import colyseus from 'colyseus'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { Client, Room } from 'colyseus.js'
import { ArenaRoom, arenas } from '../api/rooms/ArenaRoom'
import { VERSION, Frame } from '../shared/model'

type Reply = { isAdmin: boolean; ok: boolean; view: number; slot: number; god: boolean; text: string }
async function until(predicate: () => boolean) {
  for (let i = 0; i < 160; i++) {
    if (predicate()) return
    await sleep(15)
  }
  throw Error('Timed out waiting for the next server state')
}
test(
  'admin actions stay server-authorized, preserve combined abilities and respect logout',
  { timeout: 15000 },
  async () => {
    const saved = process.env.ADMIN_PASSWORD
    const pass = randomUUID()
    process.env.ADMIN_PASSWORD = pass
    const http = createServer()
    const server = new colyseus.Server({
      transport: new WebSocketTransport({ server: http }),
      gracefullyShutdown: false,
      greet: false,
    })
    server.define('arena', ArenaRoom)
    const rooms: Room[] = []
    try {
      await server.listen(0, '127.0.0.1')
      const address = http.address()
      if (!address || typeof address === 'string') throw Error('No test port')
      const client = new Client('ws://127.0.0.1:' + address.port)
      async function join(nickname: string) {
        const room = await client.joinOrCreate('arena', { version: VERSION, nickname })
        rooms.push(room)
        let frame: Frame
        let reply: Reply
        room.onMessage('frame', (m: Frame) => (frame = m))
        room.onMessage('admin', (m: Reply) => (reply = m))
        room.send('ready')
        await until(() => !!frame)
        return {
          frame: () => frame,
          send: async (type: string, body?: unknown) => {
            const prior = reply
            room.send(type, body)
            await until(() => !!reply && reply !== prior)
            return reply
          },
        }
      }
      const a = await join('admin'),
        b = await join('other')
      const sim = [...arenas][0]
      assert.equal((await b.send('admin_action', { action: 'power' })).ok, false)
      assert.equal((await b.send('admin_action', { action: 'unlimitedAmmo' })).ok, false)
      assert.equal(b.frame().self.unlimitedAmmo, false)
      assert.equal(b.frame().roster, undefined)
      assert.equal((await a.send('admin_login', { password: pass })).isAdmin, true)
      const act = (action: string, target?: number) => a.send('admin_action', { action, target })
      assert.ok((await act('god')).god)
      assert.ok((await act('heal')).god)
      assert.ok((await act('power')).god)
      assert.ok((await act('unlimitedAmmo')).ok)
      await until(() => a.frame().self.unlimitedAmmo)
      assert.equal((await act('view')).view, 2)
      assert.equal((await act('weapon', 0)).slot, 0)
      assert.equal((await act('weapon', 5)).slot, 1)
      assert.ok(!(await act('weapon', -1)).ok)
      await until(() => a.frame().self.view === 2 && a.frame().self.multi === 5 && !!a.frame().self.slots[1])
      assert.equal(a.frame().roster?.[0]?.id, b.frame().self.id)
      const old = b.frame().self.life
      for (const t of sim.tanks) if (t.bot) t.kills = 20
      await act('reset')
      await until(() => b.frame().self.life > old)
      assert.ok(sim.tanks.filter((t) => t.bot).every((t) => t.kills === 0))
      assert.ok(a.frame().self.god)
      await a.send('admin_logout')
      await until(
        () =>
          !a.frame().self.god &&
          !a.frame().self.unlimitedAmmo &&
          a.frame().self.view === 1 &&
          !a.frame().roster,
      )
      assert.equal((await act('reset')).ok, false)
    } finally {
      await Promise.all(rooms.map((r) => r.leave()))
      await server.gracefullyShutdown(false)
      if (saved === undefined) delete process.env.ADMIN_PASSWORD
      else process.env.ADMIN_PASSWORD = saved
    }
  },
)
