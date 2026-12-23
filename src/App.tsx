import { useCallback, useEffect, useState } from 'react'
import Game from './pages/Game'
import Lobby from './pages/Lobby'
import { Panel } from './components/Panel'
import { audio, Settings } from './game/GameEngine'
export default function App() {
  const [name, enter] = useState('')
  const [error, notify] = useState('')
  const [dialog, open] = useState<number>(0)
  const [options, update] = useState<Settings>(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('steel.options') || 'null') ?? {
          quality: -1,
          sound: true,
          shake: true,
        }
      )
    } catch {
      return { quality: -1, sound: true, shake: true }
    }
  })
  const exit = useCallback((message = '') => {
    enter('')
    notify(message)
    open(0)
    if (location.pathname === '/play') history.replaceState(null, '', '/')
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.defaultPrevented) open((v) => (v ? 0 : 1))
    }
    const pop = () => exit()
    window.addEventListener('keydown', key)
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('popstate', pop)
    }
  }, [exit])
  return (
    <>
      {name ? (
        <Game name={name} options={options} paused={!!dialog} menu={() => open(1)} fail={exit} />
      ) : (
        <Lobby
          error={error}
          menu={(guide) => open(guide ? 2 : 1)}
          join={(n) => {
            if (options.sound) audio.unlock()
            localStorage.setItem('steel.nickname', n)
            history.pushState(null, '', '/play')
            enter(n)
            notify('')
          }}
        />
      )}
      {dialog > 0 && (
        <Panel
          guide={dialog === 2}
          close={() => open(0)}
          options={options}
          update={(o) => {
            update(o)
            localStorage.setItem('steel.options', JSON.stringify(o))
          }}
          exit={name ? () => exit() : undefined}
        />
      )}
    </>
  )
}
