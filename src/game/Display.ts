import type { Application, Sprite, Texture } from 'pixi.js'
import type { Art } from './art'

// The same prepainted sprites work on WebGL and on browsers with GPU acceleration disabled.
export class Display {
  private app?: Application
  private pixi?: typeof import('pixi.js')
  private pool: Sprite[] = []
  private active = 0
  private textures = new Map<Art, Texture>()
  private ctx: CanvasRenderingContext2D
  width = 0
  height = 0
  scale = 1
  ratio = 1
  constructor(public canvas: HTMLCanvasElement) {}
  async init() {
    if (document.createElement('canvas').getContext('webgl2')) {
      try {
        const pixi = await import('pixi.js')
        const app = new pixi.Application()
        await app.init({
          canvas: this.canvas,
          preference: 'webgl',
          autoStart: false,
          background: 0xa3b5b5,
          antialias: false,
        })
        this.app = app
        this.pixi = pixi
        return
      } catch (e) {
        console.warn('WebGL 初始化失败', e)
      }
    }
    this.ctx = this.canvas.getContext('2d', { alpha: false })!
  }
  resize(quality: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    const ratio = Math.min(window.devicePixelRatio || 1, [1, 1.5, 2][quality])
    if (w === this.width && h === this.height && this.ratio === ratio) return
    this.width = w
    this.height = h
    this.ratio = ratio
    this.scale = Math.max(w / 1480, h / 1040, Math.min(w / 1120, h / 640))
    if (this.app) this.app.renderer.resize(w, h, ratio)
    else {
      this.canvas.width = w * ratio
      this.canvas.height = h * ratio
    }
  }
  begin() {
    this.active = 0
    if (!this.app) {
      const c = this.ctx
      c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
      c.fillStyle = '#9bacab'
      c.fillRect(0, 0, this.width, this.height)
    }
  }
  put(art: Art, x: number, y: number, w: number, h: number, a = 0, alpha = 1) {
    if (alpha <= 0 || w <= 0 || h <= 0) return
    if (this.app) {
      let texture = this.textures.get(art)
      if (!texture) {
        texture = this.pixi.Texture.from(art, true)
        this.textures.set(art, texture)
      }
      let sprite = this.pool[this.active++]
      if (!sprite) {
        sprite = new this.pixi.Sprite(texture)
        sprite.anchor.set(0.5)
        this.app.stage.addChild(sprite)
        this.pool.push(sprite)
      }
      sprite.visible = true
      sprite.texture = texture
      sprite.position.set(x, y)
      sprite.rotation = a
      sprite.width = w
      sprite.height = h
      sprite.alpha = alpha
    } else {
      const c = this.ctx
      c.save()
      c.translate(x, y)
      if (a) c.rotate(a)
      c.globalAlpha = alpha
      c.drawImage(art, -w / 2, -h / 2, w, h)
      c.restore()
    }
  }
  finish() {
    if (!this.app) return
    for (let i = this.active; i < this.pool.length; i++) this.pool[i].visible = false
    this.app.render()
  }
  drop(art: Art) {
    this.textures.get(art)?.destroy(true)
    this.textures.delete(art)
  }
  destroy() {
    this.app?.destroy({ removeView: false }, { children: true })
    for (const texture of this.textures.values()) texture.destroy(true)
    this.textures.clear()
  }
}
