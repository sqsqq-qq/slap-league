const fs = require('node:fs')
const assert = require('node:assert/strict')
const code = require('esbuild').buildSync({
  stdin: {
    contents: fs
      .readFileSync(process.argv[2] || 'art.js', 'utf8')
      .replace(
        'renderer.render(scene, camera)',
        'renderer.render(scene, camera); canvas.renderStats=renderer.info.render',
      ),
    resolveDir: process.cwd(),
  },
  bundle: true,
  loader: { '.glb': 'binary' },
  define: { 'import.meta.envBake': 'false' },
  write: false,
}).outputFiles[0].text
require('./browser.cjs')(async (b) => {
  for (const [width, height] of [
    [1280, 720],
    [360, 800],
  ]) {
    const p = await b.newPage({ viewport: { width, height } })
    await p.setContent(
      '<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas id="arena"></canvas>',
    )
    await p.addScriptTag({ content: code })
    const stats = await p.evaluate(() => {
      const frames = []
      for (const pair of [
        [0, 1],
        [2, 3],
        [4, 5],
      ]) {
        drawArena(pair)
        for (const [phase, t] of [
          ['aim', 0],
          ['hit', 65],
        ]) {
          renderGame(phase, t, 0, false, true, 17)
          const { calls, triangles } = document.querySelector('canvas').renderStats
          frames.push([calls, triangles])
        }
      }
      return frames
    })
    console.log(width, height, JSON.stringify(stats))
    if (!process.argv[2])
      for (const [calls, triangles] of stats) assert.ok(calls < 100 && triangles < 180000)
    await p.close()
  }
})
