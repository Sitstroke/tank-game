import app from './app'
import colyseus from 'colyseus'
import { createServer } from 'node:http'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { networkInterfaces } from 'node:os'
import { ArenaRoom } from './rooms/ArenaRoom'
const port = Number(process.env.PORT || 3001)
const gameServer = new colyseus.Server({ transport: new WebSocketTransport({ server: createServer(app) }) })
gameServer.define('arena', ArenaRoom)
gameServer.listen(port, process.env.HOST || '0.0.0.0').then(() => {
  console.log('钢铁乱斗  http://localhost:' + port)
  if (!process.env.HOST)
    for (const ip of Object.values(networkInterfaces()).flat()) {
      if (ip?.family !== 'IPv4' || ip.internal) continue
      // 只提示局域网可直连的私有地址，过滤 169.254.x 与虚拟网卡/VPN 地址
      const a = ip.address
      if (!(a.startsWith('192.168.') || a.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(a))) continue
      console.log('同一网络的手机打开  http://' + a + ':' + port)
    }
})
