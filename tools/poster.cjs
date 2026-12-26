const fs = require('node:fs')
const code = fs
  .readFileSync('art.js', 'utf8')
  .replace(
    'if (import.meta.envBake)',
    fs.readFileSync('tools/poster.js', 'utf8') + '\nif (import.meta.envBake)',
  )
const src = require('esbuild').buildSync({
  stdin: { contents: code, resolveDir: process.cwd() },
  bundle: true,
  loader: { '.glb': 'binary' },
  define: { 'import.meta.envBake': 'false' },
  write: false,
}).outputFiles[0].text
require('./browser.cjs')(async (b) => {
  const p = await b.newPage()
  await p.setContent('<canvas id="arena"></canvas>')
  await p.addScriptTag({ content: src })
  for (const name of ['icon', 'cover']) {
    const url = await p.evaluate((square) => renderPoster(square), name === 'icon')
    fs.writeFileSync('release/media/' + name + '.png', Buffer.from(url.split(',')[1], 'base64'))
  }
})
