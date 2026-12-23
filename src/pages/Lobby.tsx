import { useEffect, useState } from 'react'
import { BookOpen, Settings2, UserRound, ArrowRight, Signal, Radio, Gamepad2 } from 'lucide-react'
import { maps } from '../../shared/maps'
import { VERSION } from '../../shared/model'
import { host } from '../game/GameEngine'
import Artwork from '../components/Artwork'
export default function Lobby({
  join,
  menu,
  error,
}: {
  join: (n: string) => void
  menu: (guide: boolean) => void
  error: string
}) {
  const [name, rename] = useState(localStorage.getItem('steel.nickname') || '')
  const [room, status] = useState<{ version: string; people: number; bots: number; map: number }>()
  const [issue, problem] = useState('')
  useEffect(() => {
    let alive = true
    async function poll() {
      try {
        const r = await fetch(host + '/api/health', { cache: 'no-store' })
        const data = await r.json()
        if (alive) {
          status(data)
          problem(data.version !== VERSION ? '游戏版本已更新，请刷新页面' : '')
        }
      } catch {
        if (alive) {
          status(undefined)
          problem('未连接到战场，正在重试…')
        }
      }
    }
    poll()
    const timer = setInterval(poll, 4500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  return (
    <main className="lobby">
      <Artwork />
      <div className="wash" />
      <header className="nav">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          STEEL ARENA
        </div>
        <button onClick={() => menu(true)}>
          <BookOpen />
          作战手册
        </button>
        <button aria-label="设置" onClick={() => menu(false)}>
          <Settings2 />
        </button>
      </header>
      <section className="intro">
        <div className="mode">
          <Radio size={16} /> 实时联机 / 自由混战
        </div>
        <h1>
          钢铁<span>乱斗</span>
        </h1>
        <p className="tagline">拾取强化，组合火力，争夺击杀榜首。</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            join(name.trim() || '车长' + Math.floor(Math.random() * 900 + 100))
          }}
        >
          <label htmlFor="name">车长昵称</label>
          <div className="name">
            <UserRound />
            <input
              id="name"
              placeholder="输入昵称或随机加入"
              maxLength={10}
              autoComplete="off"
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
            <small>{name.length}/10</small>
          </div>
          <button className="go" type="submit">
            进入战场
            <ArrowRight />
          </button>
          <div className="status" role="status">
            <i className={room ? 'ok' : ''} />
            {issue || error || (!room ? '连接中…' : room.people + ' 名真人 · ' + room.bots + ' 辆人机')}{' '}
            {!issue && !error && room && <span>{maps[room.map]?.[0] || '自动补齐至 12 辆'}</span>}
          </div>
        </form>
      </section>
      <footer>
        <span>
          <Gamepad2 />
          电脑与手机同场
        </span>
        <span>9 张地图</span>
        <span>8 种副武器</span>
        <b>
          <Signal />
          {room ? '战场在线' : '正在连接'}
        </b>
      </footer>
    </main>
  )
}
