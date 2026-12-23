import { useState } from 'react'
import { X, BookOpen, Settings2, LogOut, Volume2, Vibrate, Monitor } from 'lucide-react'
import { weapons, resources, perks } from '../../shared/model'
import { maps, terrain } from '../../shared/maps'
import { glyphs, colors } from '../game/art'
import { Settings, audio } from '../game/GameEngine'

export function Glyph({ kind }: { kind: number }) {
  return (
    <svg
      className="glyph"
      viewBox="-13 -13 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[kind]} />
    </svg>
  )
}
export function Panel({
  options,
  update,
  close,
  guide,
  exit,
}: {
  options: Settings
  update: (s: Settings) => void
  close: () => void
  guide: boolean
  exit?: () => void
}) {
  const [page, pageTo] = useState(guide ? 1 : 0)
  return (
    <div
      className="overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="panel" role="dialog" aria-label="作战菜单">
        <header>
          <button className={!page ? 'chosen' : ''} onClick={() => pageTo(0)}>
            <Settings2 />
            设置
          </button>
          <button className={page ? 'chosen' : ''} onClick={() => pageTo(1)}>
            <BookOpen />
            作战手册
          </button>
          <button aria-label="关闭" className="close" onClick={close}>
            <X />
          </button>
        </header>
        {page === 0 ? (
          <div className="scroll prefs">
            <h3>
              <Monitor />
              画质
            </h3>
            <div className="choices">
              {['自动', '流畅', '均衡', '高清'].map((s, i) => (
                <button
                  key={s}
                  className={options.quality === i - 1 ? 'selected' : ''}
                  onClick={() => update({ ...options, quality: i - 1 })}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              className="row"
              onClick={() => {
                audio.unlock()
                update({ ...options, sound: !options.sound })
              }}
            >
              <Volume2 />
              战斗音效
              <i className={options.sound ? 'on' : ''} />
            </button>
            <button className="row" onClick={() => update({ ...options, shake: !options.shake })}>
              <Vibrate />
              镜头震动
              <i className={options.shake ? 'on' : ''} />
            </button>
            {exit && (
              <>
                <p>打开菜单期间战斗仍在继续。离开后，本场战绩和背包会清空。</p>
                <button className="leave" onClick={exit}>
                  <LogOut />
                  离开战场
                </button>
              </>
            )}
            <button className="go" onClick={close}>
              {exit ? '返回战场' : '完成'}
            </button>
          </div>
        ) : (
          <div className="scroll guide">
            <div className="tabs">
              {['操作', '副武器', '强化', '地图'].map((s, i) => (
                <button key={s} className={page === i + 1 ? 'selected' : ''} onClick={() => pageTo(i + 1)}>
                  {s}
                </button>
              ))}
            </div>
            {page === 1 && (
              <>
                <h3>持续混战 · 按累计击杀排名</h3>
                <p>
                  蓝车是你，红车是对手。靠近补给自动拾取，金箱提供副武器。每次升级增加 20
                  生命上限并回满血。阵亡立即重生，保留击杀，清空成长与背包。
                </p>
                <h3>键盘与鼠标</h3>
                <p>
                  WASD 或方向键移动，鼠标瞄准。按住左键连射，右键或空格使用副武器。数字 1–3
                  或滚轮切槽，背包满时靠近金箱按 E 替换当前槽。
                </p>
                <h3>手机横屏</h3>
                <p>
                  左摇杆移动，拨动右摇杆瞄准并连射。点槽位切换，按副炮键使用。背包已满时靠近新金箱，点「替换」。点小地图或排行榜可收起。
                </p>
                <p>同名武器补满弹药或时间，已满的补给留给其他车。限时武器切槽后继续计时。</p>
              </>
            )}
            {page === 2 &&
              weapons.map((w, i) => (
                <article key={w.name}>
                  <b>
                    <Glyph kind={i + 7} />
                  </b>
                  <div>
                    <strong>{w.name}</strong>
                    <em>
                      {w.mode === 'ammo' ? w.max + ' 发' : w.mode === 'time' ? w.max + ' 秒' : '冷却 12 秒'}
                    </em>
                    <p>{w.tip}</p>
                  </div>
                </article>
              ))}
            {page === 3 &&
              resources.map((w, i) => (
                <article key={w}>
                  <b style={{ background: colors[i], color: 'white' }}>
                    <Glyph kind={i} />
                  </b>
                  <div>
                    <strong>{w}</strong>
                    <p>{perks[i]}</p>
                  </div>
                </article>
              ))}
            {page === 4 && (
              <>
                <p>每 8 分钟换图，提前 30 秒预告。战绩、成长、武器与剩余时间全部保留。</p>
                {terrain.map((t, i) => (
                  <div key={t}>
                    <h3>{t}</h3>
                    {maps.slice(i * 3, i * 3 + 3).map(([n, d]) => (
                      <p key={n}>
                        {n} · {d}
                      </p>
                    ))}
                  </div>
                ))}
                <h3>地形机关</h3>
                <p>
                  水泥墙挡炮，木箱可击碎，油桶会连爆。绿色箭头短时加速。草丛可隐蔽，开火或敌人靠近会暴露。
                </p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
