// Compare continuous full-scene renders using the same scripted motion, independent of the game's idle cap.
const fs = require('node:fs')
const sources = process.argv.slice(2)
if (!sources.length) sources.push('art.js')
require('./browser.cjs')(async (browser) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  for (const source of sources) {
    const code = require('esbuild').buildSync({
      stdin: {
        contents: fs
          .readFileSync(source, 'utf8')
          .replace(
            'renderer.render(scene, camera)',
            'renderer.render(scene, camera); window.testInfo=renderer.info',
          ),
        resolveDir: process.cwd(),
      },
      bundle: true,
      loader: { '.glb': 'binary' },
      define: { 'import.meta.envBake': 'false' },
      write: false,
    }).outputFiles[0].text
    await page.goto('about:blank')
    await page.setContent(
      '<style>body{margin:0}canvas{width:1280px;height:720px}</style><canvas id="arena"></canvas>',
    )
    await page.addScriptTag({ content: code })
    for (const quality of [1, 2, 3]) {
      const result = await page.evaluate(async (quality) => {
        setQuality(quality)
        drawArena([0, 1])
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const times = []
        let previous = await frame()
        for (let i = 0; i < 150; i++) {
          const n = i % 60
          renderGame(
            n < 22 ? 'swing' : 'hit',
            (n < 22 ? n : n - 22) * 16.67,
            Math.floor(i / 60) % 2,
            false,
            true,
            16.67,
          )
          const now = await frame()
          if (i >= 30) times.push(now - previous)
          previous = now
        }
        times.sort((a, b) => a - b)
        const resources = () => [testInfo.memory.geometries, testInfo.memory.textures]
        const scene = [testInfo.render.calls, testInfo.render.triangles]
        const cycle = () => {
          for (let j = 0; j < 6; j++) drawArena([j, (j + 1) % 6])
          drawArena([0, 1])
        }
        cycle()
        const before = resources()
        cycle()
        const after = resources()
        return {
          quality,
          scene,
          before,
          after,
          fps: Math.round((1000 * times.length) / times.reduce((a, b) => a + b)),
          median: times[60].toFixed(1),
          p95: times[114].toFixed(1),
        }
      }, quality)
      console.log(source, JSON.stringify(result))
    }
  }
})
