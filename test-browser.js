// npm run test:browser with a running server. BROWSER_PATH can point to Chrome or Edge.
import puppeteer from 'puppeteer'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
const localEdge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const executablePath =
  process.env.BROWSER_PATH ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', localEdge].find((p) => existsSync(p))
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  pipe: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
  ],
})
const url = 'http://127.0.0.1:' + Number(process.env.PORT || 3001)
const errors = []
async function join(name, mobile = false) {
  const p = await browser.newPage()
  p.on('pageerror', (err) => errors.push(String(err)))
  await p.setViewport({
    width: mobile ? 844 : 1280,
    height: mobile ? 390 : 720,
    hasTouch: mobile,
    isMobile: mobile,
  })
  await p.goto(url)
  await p.type('#name', name)
  await p.click('.go')
  await p.waitForSelector('.belt', { timeout: 12000 })
  return p
}
try {
  const desktop = await join('蓝车')
  await desktop.click('.adminbtn')
  await desktop.type('.adminbox input', '123')
  await desktop.waitForSelector('.slot.active:nth-child(1)')
  await desktop.keyboard.press('Escape')
  await desktop.waitForSelector('.adminbox', { hidden: true })
  assert.equal(await desktop.$('.panel'), null)
  await desktop.mouse.move(970, 355)
  await desktop.keyboard.down('d')
  await desktop.mouse.down()
  await wait(400)
  await desktop.keyboard.press('2')
  await desktop.mouse.up()
  await desktop.keyboard.up('d')
  await desktop.waitForSelector('.slot.active:nth-child(2)')
  const mobile = await join('手机', true)
  const session = await mobile.createCDPSession()
  const points = await mobile.evaluate(() =>
    ['.left', '.right'].map((css, id) => {
      const b = document.querySelector(css).getBoundingClientRect()
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }),
  )
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', points)
  points[0].y -= 30
  points[1].x -= 30
  await touch('touchMove', points)
  await wait(400)
  assert.equal(
    await mobile.$$eval('.stick', (els) => els.filter((el) => el.style.getPropertyValue('--stick')).length),
    2,
  )
  await touch('touchEnd', [])
  await mobile.tap('.slot:nth-child(3)')
  await mobile.waitForSelector('.slot.active:nth-child(3)')
  const info = await (await fetch(url + '/api/health')).json()
  assert.ok(info.people >= 2)
  await mobile.tap('.settings')
  await mobile.waitForSelector('.leave', { visible: true })
  await mobile.tap('.leave')
  await mobile.waitForSelector('#name')
  await desktop.bringToFront()
  await desktop.keyboard.press('Escape')
  await desktop.waitForSelector('.leave', { visible: true, timeout: 5000 })
  await desktop.click('.leave')
  await desktop.waitForSelector('#name')
  assert.deepEqual(errors, [])
  console.log('Desktop and mobile passed', info)
} finally {
  await browser.close()
}
