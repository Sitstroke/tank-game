import { Effect, Point, dist } from '../../shared/model'
import { Art, Ctx, paint, rect, line, disk, blue, red, gold, ink } from './art'
export function effectArt(key: string): Art {
  return paint(
    100,
    100,
    (c) => {
      if (key === 'blast' || key === 'fire' || key === 'spark') {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 48)
        g.addColorStop(0, 'white')
        g.addColorStop(0.23, '#fffab9')
        g.addColorStop(0.5, '#ffb729da')
        g.addColorStop(1, '#ff802100')
        c.fillStyle = g
        c.fillRect(-50, -50, 100, 100)
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4)
          line(c, [6, 0, 14 + (i % 3) * 9, 0], i % 2 ? '#fffbd5' : gold, 2.8)
        }
        disk(c, 0, 0, 8, '#fff')
      } else if (key === 'emp' || key === 'break') {
        disk(c, 0, 0, 46, '#77d7ff32', '#11a4ff', 2)
        c.setLineDash([5, 5])
        disk(c, 0, 0, 42, 'transparent', '#fff', 1.5)
      } else if (key === 'shield' || key === 'hit') {
        c.beginPath()
        c.arc(0, 0, 45, -0.85, 0.85)
        c.strokeStyle = key === 'shield' ? '#74f7ff' : '#ff6628'
        c.lineWidth = 8
        c.stroke()
      } else if (key === 'laser') {
        rect(c, -50, -48, 100, 96, 1, '#ff3c2459')
        rect(c, -50, -26, 100, 52, 1, '#ff5430')
        rect(c, -50, -12, 100, 24, 1, '#fffdbe')
      } else if (key === 'flame') {
        c.beginPath()
        c.moveTo(-50, 0)
        c.arc(-50, 0, 99, -0.46, 0.46)
        c.closePath()
        const g = c.createLinearGradient(-50, 0, 50, 0)
        g.addColorStop(0, 'white')
        g.addColorStop(0.36, '#ffcb2b')
        g.addColorStop(1, '#ff451600')
        c.fillStyle = g
        c.fill()
        for (let i = 0; i < 7; i++) disk(c, i * 10 - 27, Math.sin(i * 4) * i * 4, 8, '#ff9d3365')
      } else if (key === 'vortex') {
        disk(c, 0, 0, 48, '#6041b52e', '#a67fff', 1)
        for (let i = 0; i < 6; i++) {
          c.rotate(Math.PI / 3)
          c.beginPath()
          c.arc(8, 5, 23, 1, 3)
          c.strokeStyle = '#7653efa8'
          c.lineWidth = 2
          c.stroke()
        }
        disk(c, 0, 0, 11, '#241d41', '#9856ff', 2)
      } else if (key === 'mine') {
        disk(c, 0, 0, 46, '#384b5b', ink, 5)
        disk(c, 0, 0, 29, red, 'white', 4)
      } else if (key === 'guard') {
        disk(c, 0, 0, 47, '#198fff20', blue, 1.5)
        c.setLineDash([16, 14])
        disk(c, 0, 0, 47, 'transparent', '#8bebff', 4)
      } else if (key === 'spawn') {
        c.setLineDash([8, 6])
        disk(c, 0, 0, 47, '#ffffff28', '#fff', 3)
      } else if (key === 'mark') {
        for (const y of [-26, 26]) rect(c, -4, y - 8, 8, 16, 0, '#2a4648')
      } else if (key === 'shadow') rect(c, -45, -43, 90, 86, 12, '#203534')
      else if (key === 'fragment') rect(c, -35, -35, 70, 70, 10, '#b77e54')
      else if (key === 'smoke') disk(c, 0, 0, 41, '#607072')
      else if (key === 'pointer') line(c, [-37, 23, 0, -16, 37, 23], blue, 15)
      else if (key === 'hp') rect(c, -49, -46, 98, 92, 15, ink)
      else rect(c, -50, -50, 100, 100, 0, key)
    },
    1.2,
  )
}
export function projectile(c: Ctx, color: string) {
  const g = c.createLinearGradient(-27, 0, 0, 0)
  g.addColorStop(0, color + '12')
  g.addColorStop(1, color)
  c.fillStyle = g
  c.fillRect(-27, -2, 27, 4)
  disk(c, 0, 0, 5.5, color, ink, 1.15)
  disk(c, 1, -1, 2.5, '#fffac4')
}
export class AudioBus {
  ctx?: AudioContext
  last = 0
  unlock() {
    try {
      this.ctx ??= new AudioContext()
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      return
    }
  }
  play(e: Effect, me: Point) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !['fire', 'hit', 'blast', 'loot', 'break', 'emp'].includes(e.type))
      return
    const d = dist(e, me)
    if (d > 540 || ctx.currentTime - this.last < (d > 50 ? 0.065 : 0.024)) return
    const now = (this.last = ctx.currentTime)
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const ping = e.type === 'loot' || e.type === 'emp',
      boom = e.type === 'blast'
    osc.type = ping ? 'sine' : boom ? 'triangle' : 'square'
    const duration = boom ? 0.32 : ping ? 0.17 : 0.085
    osc.frequency.setValueAtTime(ping ? 490 : boom ? 115 : 190, now)
    osc.frequency.exponentialRampToValueAtTime(ping ? 900 : 35, now + duration)
    gain.gain.setValueAtTime((boom ? 0.16 : ping ? 0.07 : 0.025) * (1 - d / 570), now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration)
  }
}
