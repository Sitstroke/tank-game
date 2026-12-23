import express from 'express'
import cors from 'cors'
import path from 'node:path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { arenas } from './rooms/ArenaRoom'
import { VERSION } from '../shared/model'

dotenv.config({ path: ['.env.local', '.env'], quiet: true })
const app = express()
app.use(cors())
app.get('/api/health', (_req, res) => {
  const room = [...arenas].find((a) => a.people < 100)
  res
    .set('Cache-Control', 'no-store')
    .json({
      success: true,
      version: VERSION,
      people: room?.people ?? 0,
      bots: room?.bots ?? 0,
      map: room?.ground.field.index ?? -1,
    })
})
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
app.use(express.static(dir))
app.get('/play', (_req, res) => res.sendFile(path.join(dir, 'index.html')))
export default app
