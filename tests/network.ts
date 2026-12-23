import { Client, Room } from 'colyseus.js'
import { VERSION, Frame, neutral } from '../shared/model'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
const endpoint = 'ws://127.0.0.1:' + Number(process.env.PORT || 3001)
const client = new Client(endpoint)
const peers: { room: Room; f?: Frame; seq: number; packets: number; bytes: number }[] = []
const botStats = []
let joinedAt = 0
try {
  for (const n of [12, 16, 20]) {
    while (peers.length < n) {
      const room = await client.joinOrCreate('arena', { version: VERSION, nickname: '验收' + peers.length })
      const peer: (typeof peers)[number] = { room, seq: 0, packets: 0, bytes: 0 }
      peers.push(peer)
      room.onMessage('frame', (f: Frame) => {
        if (peer.f) assert.ok(f.tick > peer.f.tick)
        else assert.ok(f.field && f.loot)
        peer.f = f
        peer.packets++
        peer.bytes += Buffer.byteLength(JSON.stringify(f))
      })
      room.send('ready')
    }
    assert.equal(new Set(peers.map((p) => p.room.id)).size, 1)
    await wait(300)
    joinedAt = Date.now()
    for (const p of peers) {
      p.bytes = p.packets = 0
    }
    const timer = setInterval(() => {
      for (const p of peers) {
        const f = p.f
        if (!f) continue
        const m = {
          ...neutral(),
          seq: ++p.seq,
          life: f.self.life,
          epoch: f.epoch,
          main: true,
          aim: (p.seq * 0.13) % 3,
          dx: 0.6,
          dy: -0.44,
        }
        p.room.send('input', m)
        if (p.seq % 12 === 0) p.room.send('input', m)
      }
    }, 1000 / 30)
    await wait(4000)
    clearInterval(timer)
    const secs = (Date.now() - joinedAt) / 1000
    assert.ok(peers.every((p) => p.f?.people === n && p.f.ack <= p.seq && p.packets > 25))
    botStats.push({
      users: n,
      remainingBots: peers[0].f.bots,
      minSnapshotsPerSecond: Math.round(Math.min(...peers.map((p) => p.packets)) / secs),
      avgJsonKBps: Math.round(peers.reduce((s, p) => s + p.bytes, 0) / n / secs / 1000),
    })
  }
  console.table(botStats)
} finally {
  await Promise.all(peers.map((p) => p.room.leave()))
}
