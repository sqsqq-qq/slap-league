const fs = require('node:fs')
const { zipSync } = require('fflate')
const { buildSync, transformSync } = require('esbuild')
const read = (file) => fs.readFileSync(file, 'utf8')
const bundle = (opts) =>
  buildSync({
    ...opts,
    bundle: true,
    loader: { '.glb': 'binary' },
    define: { 'import.meta.envBake': 'false' },
    target: 'es2020',
    minify: true,
    write: false,
  }).outputFiles[0].text
const scene = bundle({ entryPoints: ['art.js'] })
const bridge = bundle({
  stdin: {
    contents: "import bridge from '@vkontakte/vk-bridge';window.slapBridge=bridge",
    resolveDir: process.cwd(),
  },
})
const files = ['platform.js', 'progress.js', 'assets/scene.js', 'fallback.js', 'gesture.js', 'game.js']
const script = (file) => (file === 'assets/scene.js' ? scene : read(file))
const html = read('index.html')
const css = read('style.css')
const resources = ['assets/hall.png', ...Array.from(css.matchAll(/url\(([^)]+)\)/g), (m) => m[1])]
const frames = Array.from(
  { length: 30 },
  (_, j) => 'assets/frames/' + Math.floor(j / 5) + '-' + (j % 5) + '.webp',
)
const dataURI = (file) =>
  'data:' +
  { png: 'image/png', woff2: 'font/woff2', webp: 'image/webp' }[file.split('.').pop()] +
  ';base64,' +
  fs.readFileSync(file).toString('base64')
const licenses =
  read('assets/LICENSE') +
  '\n' +
  read('assets/three-license.txt') +
  '\n' +
  read('assets/arm-LICENSE.txt')
fs.mkdirSync('dist', { recursive: true })
fs.mkdirSync('release', { recursive: true })
fs.writeFileSync('assets/scene.js', scene)
const standalone = html
  .replace('src="assets/hall.png"', () => 'src="' + dataURI('assets/hall.png') + '"')
  .replace(
    '<link rel="stylesheet" href="style.css">',
    () =>
      '<style>' +
      css.replace(/url\(([^)]+)\)/g, (_, file) => 'url(' + dataURI(file) + ')') +
      '</style>',
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) =>
      '<script>' +
      (file === 'fallback.js'
        ? 'window.offlineFrames=' + JSON.stringify(frames.map(dataURI)) + ';'
        : '') +
      script(file).replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace('</body>', () => '<template id="licenses">' + licenses + '</template></body>')
fs.writeFileSync('dist/slap.html', standalone)
if (process.argv.includes('--local')) process.exit(0)
const androidHTML = standalone
  .replace('<html lang="ru">', '<html lang="ru" data-host="android">')
  .replace(
    script('platform.js'),
    () =>
      transformSync(script('platform.js'), {
        define: { 'document.documentElement.dataset.host': '"android"' },
        minifySyntax: true,
      }).code,
  )
if (androidHTML.includes('Тест без рекламы')) throw Error('offline test in mobile')
fs.mkdirSync('android/assets', { recursive: true })
fs.writeFileSync('android/assets/index.html', androidHTML)
for (const target of ['yandex', 'vk']) {
  const isVK = target === 'vk'
  const sdk = isVK ? '<script src="bridge.js"></script>' : '<script src="/sdk.js"></script>'
  const zip = {}
  const add = (name, body) => {
    zip[name] = Buffer.from(body)
  }
  add(
    'index.html',
    html
      .replace('<html lang="ru">', '<html lang="ru" data-host="' + target + '">')
      .replace('<body', sdk + '\n<body'),
  )
  add('style.css', transformSync(css, { loader: 'css', minify: true }).code)
  for (const file of files) {
    const source = script(file)
    add(
      file,
      file === 'platform.js'
        ? transformSync(source, {
            define: { 'document.documentElement.dataset.host': JSON.stringify(target) },
            minifySyntax: true,
          }).code
        : source,
    )
  }
  for (const file of [...frames, ...resources]) add(file, fs.readFileSync(file))
  if (isVK) add('bridge.js', bridge)
  add('licenses.txt', licenses + (isVK ? '\n' + read('node_modules/@vkontakte/vk-bridge/LICENSE') : ''))
  const out = zipSync(zip, { level: 6 })
  fs.writeFileSync('release/' + target + '.zip', out)
  console.log(target, out.length)
}
