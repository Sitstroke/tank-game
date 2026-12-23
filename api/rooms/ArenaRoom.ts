import colyseus, { type Client } from 'colyseus'
import { HZ, Tank, VERSION, weapons } from '../../shared/model'
import { Simulation } from './Simulation'
const { Room, ServerError } = colyseus
type Session = { t: Tank; ready: boolean; terrain: number; loot: number; admin: boolean }
export const arenas = new Set<Simulation>()
export class ArenaRoom extends Room {
  maxClients = 100
  sim = new Simulation()
  sessions = new Map<Client, Session>()
  private readonly pass = process.env.ADMIN_PASSWORD
  private tries = new Map<Client, { n: number; until: number }>()
  private say(client: Client, ok: boolean, action: string, text: string) {
    const s = this.sessions.get(client)
    client.send('admin', {
      ok,
      action,
      text,
      isAdmin: !!s?.admin,
      god: !!s?.t.god,
      view: s?.admin ? s.t.view : 1,
      slot: s?.t.slot,
    })
  }
  onCreate() {
    arenas.add(this.sim)
    this.setPatchRate(null)
    this.onMessage('ready', (client) => {
      const s = this.sessions.get(client)
      if (s) s.ready = true
    })
    this.onMessage('input', (client, data) => {
      const session = this.sessions.get(client)
      if (session?.ready) this.sim.input(session.t, data)
    })
    this.onMessage('admin_login', (client, data) => {
      const s = this.sessions.get(client)
      if (!s) return
      if (!this.pass) {
        this.say(client, false, 'login', '服务器未设置管理员密码')
        return
      }
      const now = Date.now(),
        rec = this.tries.get(client)
      if (rec && rec.until > now) {
        this.say(
          client,
          false,
          'login',
          '尝试过于频繁，请 ' + Math.ceil((rec.until - now) / 1000) + ' 秒后再试',
        )
        return
      }
      if (typeof data?.password === 'string' && data.password === this.pass) {
        s.admin = true
        this.tries.delete(client)
        this.say(client, true, 'login', '管理员已登录')
      } else {
        const n = (rec && rec.until <= now ? rec.n : 0) + 1
        if (n >= 5) {
          this.tries.set(client, { n: 0, until: now + 30000 })
          this.say(client, false, 'login', '密码错误 5 次，已锁定 30 秒')
        } else {
          this.tries.set(client, { n, until: 0 })
          this.say(client, false, 'login', '密码错误，还可尝试 ' + (5 - n) + ' 次')
        }
      }
    })
    this.onMessage('admin_logout', (client) => {
      const s = this.sessions.get(client)
      if (!s?.admin) return
      s.admin = false
      s.t.god = false
      s.t.unlimitedAmmo = false
      s.t.view = 1
      this.say(client, true, 'logout', '已退出管理员')
    })
    this.onMessage('admin_action', (client, data) => {
      const s = this.sessions.get(client)
      const action = typeof data?.action === 'string' ? data.action : ''
      if (!s?.admin) {
        this.say(client, false, action, '需要管理员权限')
        return
      }
      const t = s.t,
        sim = this.sim
      switch (action) {
        case 'god':
          t.god = !t.god
          if (t.god) {
            t.spawn = 0
            t.hp = t.max
          }
          this.say(client, true, action, t.god ? '无敌模式已开启' : '无敌模式已关闭')
          break
        case 'heal':
          t.hp = t.max
          t.shield = 200
          t.spawn = t.god ? 0 : sim.tick + HZ * 2
          this.say(client, true, action, '已回满生命并获得 200 护盾')
          break
        case 'power':
          t.hp = t.max
          t.shield = 200
          t.spawn = t.god ? 0 : sim.tick + HZ * 2
          t.multi = 5
          t.size = 3
          t.rate = 3
          t.speed = 2
          this.say(client, true, action, '火力全开：5 连发 / 3 倍重弹 / 3 倍攻速 / 2 倍移速')
          break
        case 'reset':
          sim.resetCombatants(new Set([...this.sessions.values()].filter((o) => o.admin).map((o) => o.t.id)))
          this.say(client, true, action, '全场玩家已重置（管理员除外）')
          break
        case 'view':
          t.view = t.view === 2 ? 1 : 2
          this.say(client, true, action, t.view === 2 ? '管理员视野 2× 已开启' : '管理员视野已恢复 1×')
          break
        case 'weapon': {
          const kind = Number.isInteger(data?.target) ? data.target : -1
          const w = weapons[kind]
          if (!w) {
            this.say(client, false, action, '未知的副武器')
            break
          }
          let i = t.slots.findIndex((x) => x?.kind === kind)
          if (i < 0) i = t.slots.indexOf(null)
          if (i < 0) i = Math.max(0, Math.min(2, t.slot))
          t.slots[i] = { kind, ammo: w.max, end: 0 }
          t.slot = i
          t.altNext = 0
          this.say(client, true, action, '已获得 ' + w.name + '（槽位 ' + (i + 1) + '）')
          break
        }
        case 'unlimitedAmmo':
          t.unlimitedAmmo = !t.unlimitedAmmo
          this.say(client, true, action, t.unlimitedAmmo ? '无限弹药已开启，按住副炮可连发' : '无限弹药已关闭')
          break
        case 'ammo':
          for (const x of t.slots)
            if (x) {
              x.ammo = weapons[x.kind].max
              x.end = 0
            }
          t.altNext = 0
          this.say(client, true, action, '已补满全部副武器')
          break
        case 'kick': {
          const id = data?.target
          for (const [c, o] of this.sessions) {
            if (o.t.id !== id || o.admin) continue
            if (o.t.bot) break
            this.say(client, true, action, '已将 ' + o.t.name + ' 移出战场')
            c.leave(4000, '被管理员移出')
            return
          }
          this.say(client, false, action, '目标不存在或是机器人')
          break
        }
        default:
          this.say(client, false, action, '未知的管理员操作')
      }
    })
    let acc = 0
    this.setSimulationInterval((dt) => {
      acc = Math.min(acc + dt, 200)
      while (acc >= 1000 / HZ) {
        acc -= 1000 / HZ
        this.sim.step()
        if (this.sim.tick % 2 === 0) {
          const snapshot = this.sim.snapshot()
          for (const [c, s] of this.sessions)
            if (s.ready) {
              const f = snapshot(s.t, s.terrain, s.loot)
              if (s.admin)
                f.roster = [...this.sessions.values()]
                  .filter((o) => o.ready && !o.admin)
                  .map(({ t }) => ({ id: t.id, name: t.name }))
              c.send('frame', f)
              s.terrain = this.sim.terrainRev
              s.loot = this.sim.lootRev
            }
          this.sim.events = []
        }
      }
    }, 1000 / HZ)
  }
  onAuth(_c: Client, options: { version: string }) {
    if (options?.version !== VERSION) throw new ServerError(4001, '游戏已更新，请刷新页面')
    return true
  }
  onJoin(c: Client, options: { nickname: string }) {
    const name =
      Array.from(
        String(options.nickname ?? '')
          .replace(/[\p{C}]/gu, '')
          .trim(),
      )
        .slice(0, 10)
        .join('') || '车长'
    this.sessions.set(c, { t: this.sim.add(name), ready: false, terrain: -1, loot: -1, admin: false })
  }
  onLeave(c: Client) {
    const s = this.sessions.get(c)
    if (s) this.sim.remove(s.t)
    this.sessions.delete(c)
    this.tries.delete(c)
  }
  onDispose() {
    arenas.delete(this.sim)
  }
}
