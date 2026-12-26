const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const dir = 'release/media/'
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync('.test/movie', { recursive: true })
const url = pathToFileURL(process.cwd() + '/dist/slap.html').href
const film = process.argv.includes('--movie')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: film ? 1 : 2 })
  p.on('pageerror', console.error)
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(220)
  }
  await p.goto(url)
  await p.waitForSelector('#loading', { state: 'hidden' })
  const shot = (file, options = {}) => p.screenshot({ path: file, scale: 'css', ...options })
  if (!film) {
    await shot('dist/menu.png')
    await p.click('#duel')
    await shot('dist/duel.png')
    await p.click('#back')
    await p.click('#league')
    await p.waitForTimeout(270)
    await shot('dist/preview.png')
    await shot(dir + 'desktop-1.jpg', { quality: 94 })
    await p.evaluate(() => {
      data.cups = 3
      data.level = 4
      data.skin = 2
      start()
    })
    await p.waitForTimeout(320)
    await shot(dir + 'desktop-2.jpg', { quality: 94 })
    const cdp = await p.context().newCDPSession(p)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    await resize(720, 1280)
    await p.evaluate(() => start())
    await p.waitForTimeout(300)
    await shot(dir + 'mobile-1.jpg', { quality: 94 })
    await p.evaluate(() => {
      data.cups = 1
      data.level = 3
      data.skin = 3
      start()
    })
    await p.waitForTimeout(400)
    await shot(dir + 'mobile-2.jpg', { quality: 94 })
    await p.evaluate(() => {
      data.skin = 0
      home()
    })
    return
  }
  // Record actual game frames at a fixed timestep. Schedule the same cues on an offline audio clock.
  await p.evaluate(() => {
    window.requestAnimationFrame = () => {}
    const clock = new OfflineAudioContext(1, 48000 * 15, 48000)
    window.master = clock
    window.frameTime = 0
    audio = new Proxy(clock, {
      get(c, key) {
        if (key === 'currentTime') return frameTime
        if (key === 'state') return 'running'
        const v = c[key]
        return typeof v === 'function' ? v.bind(c) : v
      },
    })
    fx = clock.createGain()
    fx.connect(clock.destination)
    bgm = clock.createGain()
    bgm.connect(clock.destination)
    mix()
    window.barTime = 0
    start()
  })
  const frames = 441
  for (let j = 0; j < frames; j++) {
    await p.evaluate((j) => {
      window.frameTime = j / 30
      if (frameTime >= barTime) {
        musicLoop()
        barTime += 0.268
      }
      if (phase === 'aim') {
        if (!gesture.active) gesture.keyDown('Space')
        if (time >= 640) gesture.keyUp('Space')
      } else if (phase === 'wait' && time > 390 && !guarded) gesture.keyDown('ArrowDown')
      if (phase === 'end' && j >= 164 && data.level === 1) $('next').click()
      tick(last + 1000 / 30)
    }, j)
    await shot('.test/movie/' + String(j).padStart(4, '0') + '.jpg', { quality: 92 })
  }
  const encoded = await p.evaluate(async () => {
    const pcm = (await master.startRendering()).getChannelData(0)
    const bytes = new Uint8Array(
      Int16Array.from(pcm, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32000)).buffer,
    )
    let result = ''
    for (let i = 0; i < bytes.length; i += 16000)
      result += String.fromCharCode(...bytes.slice(i, i + 16000))
    return btoa(result)
  })
  fs.writeFileSync('.test/movie/audio.raw', Buffer.from(encoded, 'base64'))
})
