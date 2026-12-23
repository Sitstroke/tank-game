import { useEffect, useRef } from 'react'
import { blue, red, chassis, turret, obstacle, pickup, line, disk, rect, ink } from '../game/art'
import { effectArt, projectile } from '../game/effects'

export default function Artwork() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext('2d')!
    function draw() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(devicePixelRatio, 2)
      canvas.width = w * d
      canvas.height = h * d
      c.setTransform(d, 0, 0, d, 0, 0)
      c.fillStyle = '#e1e8e0'
      c.fillRect(0, 0, w, h)
      const small = w < 700 && h > w
      const s = small ? w / 700 : Math.min(w / 1360, h / 800)
      c.translate(small ? w * 0.43 : w * 0.68, small ? h * 0.265 : h * 0.55)
      c.scale(s, s)
      c.rotate(-0.14)
      for (const a of [0, Math.PI]) {
        c.save()
        c.rotate(a)
        c.fillStyle = '#b6d59e'
        c.beginPath()
        c.moveTo(-1200, -140)
        c.lineTo(-330, -140)
        c.lineTo(-210, -270)
        c.lineTo(210, -270)
        c.lineTo(400, -480)
        c.lineTo(1600, -480)
        c.lineTo(1600, -1600)
        c.lineTo(-1600, -1600)
        c.fill()
        c.strokeStyle = '#fffdf195'
        c.lineWidth = 9
        c.stroke()
        c.setLineDash([38, 30])
        line(c, [-1200, -110, -300, -110, -184, -238, 226, -238, 425, -448, 1300, -448], '#fffdf4ce', 5)
        c.setLineDash([])
        c.restore()
      }
      for (let x = -1800; x < 1600; x += 115)
        for (let y = -900; y < 900; y += 115) {
          c.strokeStyle = '#44644b19'
          c.lineWidth = 1.5
          c.strokeRect(x, y, 115, 115)
          line(c, [x + 3, y + 10, x + 3, y + 3, x + 10, y + 3], '#45614d25', 2)
        }
      c.setLineDash([30, 15])
      disk(c, 4, 7, 226, 'transparent', '#fffdf7d6', 6)
      c.setLineDash([])
      function cover(x: number, y: number, w: number, h: number, kind: 'wood' | 'wall' | 'barrel') {
        c.save()
        c.translate(x, y)
        rect(c, -w / 2 + 7, -h / 2 + 14, w, h, 8, '#122a3038')
        obstacle(c, { x: 0, y: 0, w, h, hp: 70, kind })
        c.restore()
      }
      cover(245, 128, 215, 72, 'wall')
      cover(380, 54, 64, 64, 'wood')
      cover(316, 54, 64, 64, 'wood')
      cover(380, -10, 64, 64, 'wood')
      cover(-296, -335, 68, 214, 'wall')
      cover(-209, -295, 64, 64, 'wood')
      cover(-145, -295, 64, 64, 'wood')
      cover(93, 345, 65, 177, 'wall')
      cover(160, 304, 50, 50, 'barrel')
      function vehicle(x: number, y: number, a: number, b: number, size: number, me: boolean) {
        c.save()
        c.translate(x, y)
        c.scale(size, size)
        c.save()
        c.rotate(a)
        for (let i = 0; i < 19; i++)
          for (const j of [-1, 1]) rect(c, -35 - i * 6, j * 16 - 4, 3, 9, 0.4, '#37595227')
        c.shadowBlur = 6
        c.shadowColor = '#132d3d6b'
        rect(c, -27, -18, 58, 45, 6, '#1d354649')
        c.shadowBlur = 0
        chassis(c, me, 2)
        c.restore()
        c.rotate(b)
        turret(c, me)
        c.restore()
      }
      vehicle(317, -209, 2.96, 2.52, 2.1, false)
      vehicle(-40, 3, -0.22, -0.54, 4.5, true)
      c.save()
      c.translate(133, -102)
      c.rotate(-0.57)
      c.drawImage(effectArt('fire'), -76, -65, 167, 130)
      c.restore()
      for (const [x, y, a] of [
        [216, -150, -0.56],
        [75, -163, 2.9],
        [214, -196, 2.9],
      ]) {
        c.save()
        c.translate(x, y)
        c.rotate(a)
        c.scale(1.8, 1.8)
        projectile(c, a < 0 ? blue : red)
        c.restore()
      }
      c.save()
      c.translate(88, 131)
      c.scale(1.75, 1.75)
      pickup(c, 8)
      c.restore()
      c.save()
      c.translate(-248, 217)
      c.scale(1.6, 1.6)
      pickup(c, 1)
      c.restore()
      c.save()
      c.translate(-30, -148)
      rect(c, -43, -13, 86, 26, 13, ink)
      c.textAlign = 'center'
      c.fillStyle = 'white'
      c.font = 'bold 14px sans-serif'
      c.fillText('YOU', 0, 5)
      line(c, [-8, 12, 0, 21, 8, 12], ink, 2)
      c.fillStyle = ink
      c.fill()
      c.restore()
    }
    draw()
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [])
  return <canvas className="artwork" ref={ref} aria-hidden />
}
