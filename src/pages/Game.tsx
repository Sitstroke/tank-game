import { useEffect, useRef, useState } from 'react'
import {
  Trophy,
  Settings2,
  ChevronDown,
  ChevronUp,
  Map,
  Navigation,
  Target,
  Move,
  RotateCw,
  RefreshCw,
  Crosshair,
  UsersRound,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react'
import { weapons, remaining, HZ } from '../../shared/model'
import { maps } from '../../shared/maps'
import { GameEngine, Settings, Hud } from '../game/GameEngine'
import { Glyph } from '../components/Panel'
export default function Game({
  name,
  options,
  menu,
  paused,
  fail,
}: {
  name: string
  options: Settings
  menu: () => void
  paused: boolean
  fail: (s: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const engine = useRef<GameEngine>()
  const initial = useRef(options)
  const [hud, set] = useState<Hud>()
  const [radar, toggle] = useState(true)
  const [board, expand] = useState(1)
  const [door, adminPanel] = useState(false)
  const [pass, type] = useState('')
  const [confirm, confirmAction] = useState<{ action: string; label: string; target?: number }>()
  const closeAdmin = () => {
    adminPanel(false)
    type('')
    confirmAction(undefined)
  }
  useEffect(() => {
    if (!door) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeAdmin()
      }
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [door])
  useEffect(() => {
    const g = new GameEngine(root.current!, initial.current, set, fail)
    engine.current = g
    g.start(name).catch((e) => {
      console.error(e)
      fail(e?.code === 4001 ? '版本已更新，请刷新页面' : '进入失败，请检查服务连接后重试')
    })
    return () => g.destroy()
  }, [name, fail])
  useEffect(() => {
    engine.current.options = options
  }, [options])
  useEffect(() => engine.current.suspend(paused || door), [paused, door])
  const f = hud?.frame,
    me = f?.self,
    slot = hud?.slot
  const left = f ? Math.ceil((f.until - f.tick) / HZ) : 0
  const time = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
  return (
    <main ref={root} className="game">
      <canvas className="battle" />
      <button
        className={'hud radar ' + (radar ? '' : 'tiny')}
        aria-label="小地图"
        onClick={() => toggle(!radar)}
      >
        <canvas width={220} height={220} className="mini" />
        {!radar && <Map />}
      </button>
      <button
        className="hud settings"
        aria-label="战斗设置"
        onClick={() => {
          closeAdmin()
          menu()
        }}
      >
        <Settings2 />
      </button>
      <button
        className={'hud adminbtn' + (hud?.admin?.isAdmin ? ' live' : '')}
        aria-label="管理员"
        disabled={!hud}
        onClick={() => (door ? closeAdmin() : adminPanel(true))}
      >
        {hud?.admin?.isAdmin ? <ShieldCheck /> : <Shield />}
      </button>
      {door && (
        <section className="adminbox" role="dialog" aria-label="管理员面板">
          <header>
            <ShieldCheck />
            <strong>管理员</strong>
            <button aria-label="关闭" onClick={closeAdmin}>
              <X />
            </button>
          </header>
          {!hud?.admin?.isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                engine.current?.adminLogin(pass)
                type('')
              }}
            >
              <input
                autoFocus
                type="password"
                autoComplete="off"
                maxLength={128}
                placeholder="输入管理员密码"
                value={pass}
                onChange={(e) => type(e.target.value)}
              />
              <button className="go" type="submit" disabled={!pass}>
                登录
              </button>
              <p>登录后可开启无敌、回满血、火力全开、全场重置与踢出玩家。</p>
            </form>
          ) : (
            <div className="acts">
              <button onClick={() => engine.current?.adminAction('god')}>
                <Shield />
                {hud.admin.god ? '无敌：开' : '无敌：关'}
              </button>
              <button onClick={() => engine.current?.adminAction('view')}>
                <Map />
                {hud.admin.view === 2 ? '视野 2×：开' : '视野 2×：关'}
              </button>
              <button onClick={() => engine.current?.adminAction('heal')}>回满血</button>
              <button onClick={() => engine.current?.adminAction('power')}>火力全开</button>
              <button
                aria-pressed={me.unlimitedAmmo}
                className="infinite"
                onClick={() => engine.current?.adminAction('unlimitedAmmo')}
              >
                无限弹药{me.unlimitedAmmo ? ' · 开' : ' · 关'}
              </button>
              <button onClick={() => engine.current?.adminAction('ammo')}>补满副武器</button>
              <button
                className="risk"
                onClick={() =>
                  confirmAction({ action: 'reset', label: '重置所有非管理员和人机的战绩、成长与装备？' })
                }
              >
                全场重置
              </button>
              {f.roster?.map((b) => (
                <button
                  key={b.id}
                  className="risk"
                  onClick={() =>
                    confirmAction({ action: 'kick', target: b.id, label: '将 ' + b.name + ' 移出战场？' })
                  }
                >
                  踢出 {b.name}
                </button>
              ))}
              <button
                onClick={() => {
                  engine.current?.adminLogout()
                  closeAdmin()
                }}
              >
                退出管理员
              </button>
            </div>
          )}
          {hud?.admin?.isAdmin && (
            <div className="arms">
              <span>选取并切换副武器</span>
              <div>
                {weapons.map((w, i) => (
                  <button key={w.name} title={w.tip} onClick={() => engine.current?.adminAction('weapon', i)}>
                    <Glyph kind={7 + i} />
                    {w.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {confirm && (
            <div className="confirm" role="alertdialog">
              <strong>{confirm.label}</strong>
              <div>
                <button onClick={() => confirmAction(undefined)}>取消</button>
                <button
                  className="risk"
                  onClick={() => {
                    engine.current?.adminAction(confirm.action, confirm.target)
                    confirmAction(undefined)
                  }}
                >
                  确认
                </button>
              </div>
            </div>
          )}
          {hud?.admin?.text && (
            <em className={hud.admin.ok ? 'ok' : 'bad'} key={hud.admin.seq}>
              {hud.admin.text}
            </em>
          )}
        </section>
      )}
      {!f ? (
        <div className="loading">
          <RefreshCw />
          正在接入战场
        </div>
      ) : (
        <>
          <div className="hud stats">
            {me.god && <ShieldCheck aria-label="无敌已开启" />}
              {me.unlimitedAmmo && <b aria-label="无限弹药已开启">∞</b>}
            <strong>{maps[f.field.index][0]}</strong>
            <time>{time}</time>
            <span />
            击杀 <b>{me.kills}</b>
          </div>
          {left <= 30 && (
            <div className="warn">
              {left} 秒后进入 {maps[f.next][0]}
            </div>
          )}
          <div className={'hud ranking state' + board}>
            <button onClick={() => expand((board + 1) % 3)} aria-label="击杀榜">
              <Trophy />
              <strong>击杀榜</strong>
              {board === 2 ? <ChevronUp /> : <ChevronDown />}
            </button>
            {board !== 0 && (
              <ol>
                {f.board.slice(0, board === 1 ? 3 : 10).map((p, i) => (
                  <li key={p.id} className={p.id === me.id ? 'mine' : ''}>
                    <b>{i + 1}</b>
                    <span>{p.id === me.id ? '你' : p.name}</span>
                    <b>{p.kills}</b>
                  </li>
                ))}
              </ol>
            )}
            {board === 2 && (
              <small>
                <UsersRound size={13} />
                {f.people} 真人 · {f.bots} 人机
              </small>
            )}
          </div>
          <div className="hud progress">
            <div>
              等级 {me.lv}
              <small>{Math.floor(me.xp / me.lv)}%</small>
            </div>
            <div className="xp">
              <i style={{ width: me.xp / me.lv + '%' }} />
            </div>
            <div className="buffs">
              {[me.multi, me.size, me.rate, Number(me.speed.toFixed(1))].map((n, i) => (
                <span key={i} className={n > 1 ? 'up' : ''}>
                  <Glyph kind={3 + i} />
                  {n}
                </span>
              ))}
            </div>
          </div>
          <div className="belt">
            {me.slots.map((s, i) => (
              <button
                key={i}
                aria-label={'武器槽 ' + (i + 1)}
                title={s ? weapons[s.kind].name : '拾取金色补给'}
                onClick={() => engine.current.select(i)}
                className={'hud slot ' + (slot === i ? 'active' : '')}
              >
                <sup>{i + 1}</sup>
                {s ? (
                  <>
                    <Glyph kind={7 + s.kind} />
                    <div>
                      <strong className="full-name">{weapons[s.kind].name}</strong>
                      <strong className="short-name">
                        {['激光炮', '导弹', '集束弹', '地雷', '黑洞炮', '加特林', '喷火器', '脉冲炮'][s.kind]}
                      </strong>
                    <small>{me.unlimitedAmmo ? '∞' : remaining(s, f.tick)}</small>
                    </div>
                  </>
                ) : (
                  <i>＋</i>
                )}
              </button>
            ))}
          </div>
          {hud.swap && (
            <button className="swap" onClick={() => engine.current.replace()}>
              E 用{weapons[hud.swap.kind - 7].name}替换{weapons[me.slots[slot]?.kind]?.name}
            </button>
          )}
          {hud.notice && <div className="notice">{hud.notice}</div>}
          {hud.kill && <div className="kill">{hud.kill}</div>}
          {(hud.hidden || me.jam > f.tick) && (
            <div className="effect">{me.jam > f.tick ? '电磁干扰' : '草丛隐蔽'}</div>
          )}
          <small className="fps">{hud.fps} FPS</small>
          <div className="touch">
            <div className="stick left" data-stick="move">
              <div>
                <Move />
              </div>
            </div>
            <div className="stick right" data-stick="aim">
              <div>
                <Crosshair />
              </div>
            </div>
            <button className="alt" data-stick="alt" aria-label="副炮">
              {me.slots[slot] ? <Glyph kind={7 + me.slots[slot].kind} /> : <Target />}
              <span>副炮</span>
            </button>
            <div className="rotate">
              <RotateCw />
              横屏体验更佳
            </div>
          </div>
          <div className="keys">
            <Navigation size={14} /> WASD 移动 左键主炮 右键副炮 1–3 切槽
          </div>
        </>
      )}
    </main>
  )
}
