const fs = require('node:fs')
const code = require('esbuild').buildSync({
  entryPoints: ['art.js'],
  bundle: true,
  loader: { '.glb': 'binary' },
  define: { 'import.meta.envBake': 'true' },
  write: false,
}).outputFiles[0].text
const poses = [
  [0, 0, 0, 0],
  [0, 0.95, 0, 0],
  [0.45, 0.24, 0, 0],
  [1, 0, 0, 0],
  [0, 0, 1, 0],
]
require('./browser.cjs')(async (b) => {
  const p = await b.newPage()
  p.on('pageerror', console.error)
  await p.setContent('<canvas id="arena" style="width:512px;height:512px"></canvas>')
  await p.addScriptTag({ content: code })
  fs.mkdirSync('assets/frames', { recursive: true })
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < poses.length; j++) {
      const src = await p.evaluate(([i, pose]) => window.bake(i, pose), [i, poses[j]])
      fs.writeFileSync(
        'assets/frames/' + i + '-' + j + '.webp',
        Buffer.from(src.split(',')[1], 'base64'),
      )
    }
})
