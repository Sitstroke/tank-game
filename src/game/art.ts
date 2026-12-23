import { maps } from '../../shared/maps'
import { Box } from '../../shared/model'

export type Ctx = CanvasRenderingContext2D
export type Art = HTMLCanvasElement
export const ink = '#163348',
  blue = '#2388ff',
  red = '#f5564b',
  gold = '#ffbd36'
export const colors = ['#28c496', '#41c583', '#27bdfa', '#925aee', '#ff8147', '#fa5576', '#27c5bc']
export function paint(w: number, h: number, draw: (c: Ctx) => void, scale = 2) {
  const surface = document.createElement('canvas')
  surface.width = Math.ceil(w * scale)
  surface.height = Math.ceil(h * scale)
  const c = surface.getContext('2d')!
  c.scale(scale, scale)
  c.translate(w / 2, h / 2)
  draw(c)
  return surface
}
export function rect(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  stroke = '',
  width = 1,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}
export function disk(c: Ctx, x: number, y: number, r: number, color: string, stroke = '', width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}
export function line(c: Ctx, points: number[], color: string, width: number) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
export function gradient(c: Ctx, r: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, -r, 0, r)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  c.fillStyle = g
  c.fill()
}
export function chassis(c: Ctx, me: boolean, frame: number) {
  const color = me ? blue : red
  for (const y of [-23, 10]) {
    rect(c, -29, y, 58, 13, 4, '#203849', '#152c39', 1.4)
    for (let x = -26 + frame; x < 25; x += 6) rect(c, x, y + 1, 3.7, 11, 1, '#587180')
    line(c, [-25, y + 1, 25, y + 1], '#93a7ac', 1)
  }
  rect(c, -26, -16, 52, 34, 8, color, ink, 1.6)
  gradient(c, 17, ...(me ? ['#7bcaff', '#278aff', '#1164d4'] : ['#ff9988', '#fc5d45', '#da3437']))
  rect(c, -23, -11, 6, 22, 2, ink)
  for (let i = -8; i <= 8; i += 4) rect(c, -22, i, 4, 1, 0, '#7b919e')
  for (const y of [-11, 7]) rect(c, 21, y, 4, 5, 1, '#fff2ab', ink, 0.7)
  line(c, [-18, -14, 18, -14], '#ffffff92', 1.2)
}
export function turret(c: Ctx, me: boolean) {
  rect(c, 8, -5, 32, 10, 2, '#93b5c5', ink, 2)
  rect(c, 15, -4, 22, 3, 1, '#dcebf2')
  rect(c, 33, -7, 10, 14, 2, '#354f60', ink, 1.5)
  rect(c, 34, -5, 7, 3, 1, '#849da9')
  rect(c, 39, -6, 2, 12, 1, me ? '#39b5ff' : '#ff9270')
  disk(c, 0, 0, 15.7, ink, ink, 1.5)
  disk(c, 0, -1, 15, me ? blue : red)
  gradient(c, 15, ...(me ? ['#72c6ff', blue, '#1151bd'] : ['#ffab91', red, '#c42730']))
  c.beginPath()
  c.arc(0, -1, 12.5, Math.PI, Math.PI * 1.68)
  c.strokeStyle = '#ffffffcb'
  c.lineWidth = 1.9
  c.stroke()
  disk(c, -1, -1, 7.5, '#3a5a72', ink, 1.4)
  line(c, [-5, -3, 3, -3], '#8ab1c8', 1.5)
  rect(c, -3, 10, 6, 2, 1, 'white')
}
export function obstacle(c: Ctx, b: Box) {
  const w = b.w - 4,
    h = b.h - 4,
    x = -w / 2,
    y = -h / 2
  switch (b.kind) {
    case 'wall': {
      rect(c, x, y + 6, w, h, 7, '#738889', '#536869', 1.5)
      rect(c, x, y, w, h, 7, '#b7c8c8', '#72898e', 1.5)
      rect(c, x + 3, y + 2, w - 6, 3, 1, '#d4e2df')
      rect(c, x + 8, y + 9, w - 16, h - 18, 3, '#819698')
      const horizontal = w > h
      for (let i = 14; i < (horizontal ? w : h) - 12; i += 13)
        rect(
          c,
          x + (horizontal ? i : 8),
          y + (horizontal ? 9 : i),
          horizontal ? 6 : w - 16,
          horizontal ? h - 18 : 6,
          0,
          '#aabdbd',
        )
      for (const s of [-1, 1])
        for (const k of [-1, 1]) disk(c, s * (w / 2 - 5), k * (h / 2 - 6), 1.3, '#617c87')
      for (let i = 0; i < 6; i++) line(c, [-16 + i * 6, h / 2, -12 + i * 6, h / 2 - 6], i % 2 ? gold : ink, 6)
      break
    }
    case 'wood':
      rect(c, x, y + 5, w, h, 6, '#985626', '#673818', 2)
      rect(c, x, y, w, h, 5, '#f1ae5d', '#754523', 2)
      rect(c, x + 6, y + 6, w - 12, h - 12, 3, '#965325')
      for (let i = 0; i < 4; i++) rect(c, x + 7 + i * 12, y + 6, 10, h - 12, 0, i % 2 ? '#c57b3f' : '#d9914c')
      for (const s of [-1, 1]) {
        line(c, [-22, 22 * s + 2, 22, -22 * s + 2], '#8b512e', 9)
        line(c, [-22, 22 * s, 22, -22 * s], '#ffbf70', 8)
        for (const k of [-1, 1]) disk(c, s * 25, k * 25, 1.6, '#94501d')
      }
      if (b.hp < 66) line(c, [-5, -30, -9, -14, 2, -5, -3, 3, 7, 9], '#693318', 2)
      if (b.hp < 32) line(c, [29, 18, 12, 20, 6, 6, -4, 11, -20, 5, -30, 8], '#693318', 3)
      break
    case 'barrel':
      disk(c, 0, 4, 22, '#97382d', ink, 2)
      disk(c, 0, 0, 22, '#f45938', '#783831', 2)
      disk(c, 0, 0, 18, '#df4129', '#ffa059', 2)
      disk(c, 9, -9, 3, ink)
      line(c, [-9, 7, 0, -8, 9, 7, -9, 7], '#ffe399', 2)
      rect(c, -1, -3, 2, 5, 0, '#ffe399')
      disk(c, 0, 4, 1, '#ffe399')
      break
    case 'boost':
      rect(c, x, y, w, h, 10, '#33989180', '#318278', 2)
      for (let i = -42; i < 52; i += 26) line(c, [i - 6, -18, i + 8, 0, i - 6, 18], '#e7fff2', 9)
      break
    case 'grass':
      rect(c, x, y, w, h, 14, '#62ac72')
      for (let i = 0; i < w; i += 18)
        for (let j = 0; j < h; j += 18) {
          const u = x + i + 8,
            v = y + j + 6 + Math.cos(i) * 4
          disk(c, u, v, 13, Math.cos(i + j) > 0.2 ? '#70bb77' : '#80c980')
          line(c, [u - 4, v, u, v + 4, u + 3, v - 4], '#a5db83', 2)
        }
  }
}
export const glyphs = [
  'M-9 0L0 -10L9 0L0 10Z M-5 0L0 4L5 0',
  'M-10 0H10 M0 -10V10',
  'M0 -10L9 -7V0Q8 7 0 10Q-8 7 -9 0V-7Z',
  'M-8 6V-4 M0 8V-9 M8 6V-4',
  'M-8 7L-5 -5L0 -10L5 -5L8 7Z M-8 2H8',
  'M-10 7L-5 -7M-2 7L3 -7M6 7L11 -7',
  'M-9 -8L-1 0L-9 8 M1 -8L9 0L1 8',
  'M-10 9L9 -10M-8 1L-2 7M4 -10H10V-4M-1 -8L-1 -5M6 1H9',
  'M-7 1Q-1 -9 10 -10Q9 1 -1 7Z M-6 1L-10 0L-5 -4H-2M-1 6V10L4 5V2 M-6 6L-10 10',
  'M-2 -10V-5M9 -6L5 -3M10 5L5 3M-5 9L-3 5M-10 -3L-5 -2M-2 1H1',
  'M-10 7H10M-8 7V1L-4 -3H4L8 1V7M0 -3V-8M-9 -7L-6 -4M9 -7L6 -4',
  'M9 -4C3 -13 -10 -7 -7 2S8 13 9 1Q8 -5 1 -4Q-5 -4 -2 2Q0 5 3 1',
  'M-10 -7H10M-10 0H10M-10 7H10M-6 -10V10M6 -10V10',
  'M0 10Q-12 8 -6 -4L-3 0Q2 -3 0 -10Q14 1 5 8L2 9Q4 4 0 3Q-3 6 0 10Z',
  'M-11 0H-6L-3 -9L2 9L6 0H11',
]
export function pickup(c: Ctx, k: number) {
  const w = k >= 7
  if (w) {
    c.setLineDash([12, 6])
    disk(c, 0, 0, 29, '#ffcf5438', '#f5a600', 2)
    c.setLineDash([])
  }
  const r = w ? 18 : 13
  rect(c, -r, -r + 3, 2 * r, 2 * r, 7, w ? '#ac6525' : '#47726a', w ? '#744a14' : ink, 1.4)
  rect(c, -r, -r, 2 * r, 2 * r, 7, w ? gold : colors[k], w ? '#985d1b' : ink, 1.4)
  line(c, [-r + 6, -r + 2, r - 6, -r + 2], '#ffffff9c', 2)
  c.scale(w ? 1.13 : 0.85, w ? 1.13 : 0.85)
  c.strokeStyle = w ? '#553416' : '#fff'
  c.lineWidth = k === 1 ? 5 : 2.8
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.stroke(new Path2D(glyphs[k]))
}
export function groundTile(index: number) {
  return paint(
    512,
    512,
    (c) => {
      c.translate(-256, -256)
      const [, , floor, green] = maps[index]
      c.fillStyle = '#' + floor
      c.fillRect(0, 0, 512, 512)
      const road = index === 5 || index === 7
      c.beginPath()
      if (road) c.rect(16, -8, 103, 528)
      else c.roundRect(16, 15, 178, 130, 22)
      c.fillStyle = '#' + green
      c.fill()
      c.strokeStyle = '#fffcf7b0'
      c.lineWidth = 6
      c.stroke()
      c.setLineDash([26, 18])
      line(c, road ? [180, 0, 180, 512] : [0, 180, 218, 180, 231, 163, 231, 0], '#fffef2bb', 3)
      if (road) line(c, [397, 0, 397, 512], '#fffef298', 4)
      else line(c, [231, 512, 231, 241, 278, 180, 512, 180], '#fffef2a6', 3)
      c.setLineDash([])
      for (let i = 0; i < 512; i += 128)
        for (let j = 0; j < 512; j += 128) {
          c.strokeStyle = '#354d5514'
          c.lineWidth = 1
          c.strokeRect(i, j, 128, 128)
          line(c, [i + 3, j + 9, i + 3, j + 3, i + 9, j + 3], '#30493820', 2)
        }
      for (let i = 0; i < 110; i++)
        rect(c, (i * 73.5) % 512, (i * i * 17) % 512, 1 + (i % 4), 1, 0, '#54706716')
      if (!road) {
        c.setLineDash([24, 14])
        disk(c, 347, 337, index === 1 ? 140 : 89, 'transparent', '#fffef493', 3)
      } else for (let i = 0; i < 4; i++) rect(c, 290 + i * 19, 100, 11, 72, 0, '#fffef49b')
    },
    1.5,
  )
}

// 经验彩豆：纯色圆点，白边隔离底色，不带渐变/阴影/发光，避免颜色渗色
export const BEAN_COLORS = [
  '#ff5d8f',
  '#ff9f1c',
  '#ffd23f',
  '#3ddc84',
  '#2ec4b6',
  '#b388ff',
  '#ff6ec7',
  '#a3e635',
]
export function bean(c: Ctx, color: string) {
  disk(c, 0, 0, 18, '#ffffff')
  disk(c, 0, 0, 15.2, color, '#173f38', 1.9)
  disk(c, -5, -6, 3.3, '#ffffff')
}
