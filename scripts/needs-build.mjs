// Keep start.bat from pairing a stale web build with a new room server.
import { readFileSync, statSync, readdirSync } from 'node:fs'
const outputs = ['dist/index.html', 'dist-server/arena.js']
const inputs = [
  'api',
  'src',
  'public',
  'shared',
  'index.html',
  'vite.config.ts',
  'package.json',
  'package-lock.json',
]
function changed(path, since) {
  const stat = statSync(path)
  if (stat.mtimeMs > since) return true
  return stat.isDirectory() && readdirSync(path).some((child) => changed(path + '/' + child, since))
}
const built = Math.min(...outputs.map((p) => statSync(p).mtimeMs))
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
if (inputs.some((p) => changed(p, built)) || !readFileSync(outputs[1], 'utf8').includes('steel-' + version))
  process.exitCode = 1
