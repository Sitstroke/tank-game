import { Simulation } from '../api/rooms/Simulation'
import { neutral } from '../shared/model'
for (const count of [12, 16, 20]) {
  for (const level of [0, 7]) {
    const sim = new Simulation(level)
    for (let i = 0; i < count; i++) sim.add('pilot' + i, true)
    for (const [i, t] of sim.tanks.entries()) {
      t.bot = false
      t.multi = 5
      t.spawn = 0
      if (!level) {
        t.x = 128 + (i % 5) * 510
        t.y = 150 + Math.floor(i / 5) * 600
      }
    }
    const ms: number[] = []
    let peak = 0,
      first = 0,
      fired = 0,
      bytes = 0
    for (let step = 1; step <= 600; step++) {
      const start = performance.now()
      for (const [i, t] of sim.tanks.entries()) {
        t.multi = 5
        sim.input(t, {
          ...neutral(),
          seq: step,
          main: true,
          life: t.life,
          epoch: sim.epoch,
          aim: step === 1 ? 0 : i * 1.72 + step * 0.009,
        })
      }
      sim.step()
      if (step === 1) {
        first = sim.shots.length
        fired = sim.fired
      }
      peak = Math.max(peak, sim.shots.length)
      if (step % 2 === 0) {
        const snap = sim.snapshot()
        for (const t of sim.tanks) {
          const f = snap(t, sim.terrainRev, sim.lootRev)
          if (t === sim.tanks[0]) bytes += JSON.stringify(f).length
        }
        sim.events = []
      }
      ms.push(performance.now() - start)
    }
    ms.sort((a, b) => a - b)
    console.log({
      count,
      level,
      fired,
      first,
      peak,
      p95ms: ms[569].toFixed(2),
      avgMs: (ms.reduce((a, b) => a + b) / 600).toFixed(2),
      jsonKBpsPerSeat: Math.round(bytes / 20000),
    })
  }
}
