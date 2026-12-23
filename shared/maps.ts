import type { Field, Box } from './model'
export const maps = [
  ['中心广场', '中心补给圈', 'e0e7dd', 'adcc97'],
  ['环形荒原', '环形补给线', 'ede1c9', 'd7be8d'],
  ['双子平原', '双侧高价值区', 'dce9d4', '96c898'],
  ['货运站', '木箱堆场', 'dfe5e0', 'aeca98'],
  ['采石场', '岩堆侧翼', 'e4e2db', 'b2c4ad'],
  ['旧机场', '长直跑道', 'dce4e8', '9fc9b5'],
  ['十字街口', '十字火力网', 'dce4df', 'a5c9a7'],
  ['仓库巷道', '平行长街', 'e5e4d9', 'b7c599'],
  ['旧城院落', '连通庭院', 'e9dfd2', 'acc89f'],
]
export const terrain = ['经典开阔场', '稀疏掩体场', '密集街区']
function shuffle(x: number[]) {
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[x[i], x[j]] = [x[j], x[i]]
  }
  return x
}
export function rotation(previous = -1) {
  const bags = [0, 3, 6].map((i) => shuffle([i, i + 1, i + 2]))
  const list: number[] = []
  for (let i = 0; i < 3; i++) {
    const order = shuffle([0, 1, 2])
    if (order[0] === Math.floor(previous / 3)) order.reverse()
    for (const group of order) list.push((previous = bags[group].pop()!))
  }
  return list
}
// Coordinates are multiples of a 64-unit tile. Each block has a stable index for a whole visit.
export function build(index: number): Field {
  const boxes: Box[] = []
  function add(kind: Box['kind'], x: number, y: number, w = 1, h = 1) {
    boxes.push({
      kind,
      x: x * 64,
      y: y * 64,
      w: w * 64,
      h: h * 64,
      hp: kind === 'wood' ? 66 : kind === 'barrel' ? 1 : 9999,
    })
  }
  const wall = (x: number, y: number, w: number, h: number) => add('wall', x, y, w, h)
  const crate = (x: number, y: number) => add('wood', x, y)
  const barrel = (x: number, y: number) => add('barrel', x + 0.125, y + 0.125, 0.75, 0.75)
  const grove = (x: number, y: number, w = 3, h = 2) => add('grass', x, y, w, h)
  const pad = (x: number, y: number) => add('boost', x, y, 2, 1)
  for (const side of [0, 1]) {
    const u = side ? 32 : 5
    pad(19, side ? 36 : 3)
    switch (index) {
      case 0:
        grove(u, 18, 3, 4)
        grove(12 + side * 13, 8 + side * 22)
        barrel(13 + side * 13, 20)
        break
      case 1:
        grove(u, 11)
        grove(u, 27)
        pad(9 + 20 * side, 20)
        barrel(19 + side, 20)
        break
      case 2:
        grove(18, 9 + side * 19, 4, 3)
        grove(u, 19)
        pad(10 + side * 18, 16 + side * 7)
        barrel(14 + 11 * side, 13)
        barrel(14 + 11 * side, 26)
        break
      case 3:
        for (const y of [5, 16, 28]) {
          const x = side ? 28 : 8
          wall(x - 2, y + 3, 6, 1.3)
          crate(x, y)
          crate(x + 1, y)
          crate(x, y + 1)
          barrel(x + 2, y)
          grove(x - 5, y + 1, 2, 3)
        }
        wall(15 + side * 9, 12, 1.3, 5)
        wall(15 + side * 9, 23, 1.3, 5)
        crate(17 + side * 5, 20)
        barrel(12 + side * 15, 19)
        pad(4 + side * 30, 23)
        break
      case 4:
        for (const y of [5, 14, 23, 32]) {
          const x = 5 + side * 26 + (y % 4)
          wall(x, y, 2.5, 2.5)
          wall(x - 1, y + 1, 1, 1.5)
          barrel(x + 3, y + 2)
          grove(x - 2, y - 2)
        }
        for (const y of [10, 19, 28]) {
          wall(13 + side * 11, y, 3, 2)
          crate(12 + side * 11, y)
        }
        pad(9 + 20 * side, 19)
        break
      case 5:
        for (const y of [5, 14, 23, 32]) {
          wall(7 + 24 * side, y, 2, 5)
          wall(12 + 15 * side, y + 2, 1, 4)
          crate(9 + 20 * side, y + 1)
          crate(10 + 20 * side, y + 1)
          barrel(13 + 13 * side, y)
          barrel(14 + 11 * side, y)
          grove(3 + 31 * side, y)
        }
        pad(15 + side * 8, 20)
        break
      case 6:
        for (const x of [4, 12, 23, 31]) {
          for (const y of [4 + side * 19, 12 + side * 19]) {
            wall(x, y, 5, 1.4)
            wall(x + (x < 20 ? 0 : 3.6), y + 1.4, 1.4, 4)
            crate(x + 2, y + 4)
            barrel(x + 2, y + 2)
          }
          grove(x, side ? 20 : 18)
        }
        pad(9 + 20 * side, 19)
        wall(17 + 5 * side, 10, 1, 5)
        wall(17 + 5 * side, 25, 1, 5)
        break
      case 7:
        for (const x of [5, 11, 16, 23, 28, 34]) {
          const y = 3 + side * 19 + (x % 2) * 2
          wall(x, y, 1.4, 6)
          wall(x, y + 9, 1.4, 5)
          crate(x, y + 6)
          if (x % 2) barrel(x + 2, y + 6)
          else grove(x + 2, y + 1, 2, 3)
        }
        wall(8 + side * 16, 19, 7, 1)
        pad(3 + 32 * side, 19)
        break
      case 8:
        for (const x of [3, 16, 29]) {
          const y = 4 + 19 * side
          wall(x, y, 8, 1)
          wall(x, y + 1, 1, 4)
          wall(x + 7, y + 1, 1, 8)
          wall(x, y + 8, 4, 1)
          wall(x + 3, y + 12, 6, 1)
          grove(x + 2, y + 3)
          barrel(x + 5, y + 6)
          crate(x + 1, y + 7)
          crate(x + 4, y + 8)
        }
        pad(12 + side * 14, 19)
        break
    }
  }
  return { index, size: 2560, boxes }
}
