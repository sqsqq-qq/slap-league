const { pathToFileURL } = require('node:url')
require('./browser.cjs')(async (browser) => {
  for (const [width, height, quality] of [
    [360, 800, 1],
    [1280, 720, 3],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(pathToFileURL(process.cwd() + '/dist/slap.html').href)
    await page.waitForSelector('#loading', { state: 'hidden' })
    console.log(
      width,
      await page.evaluate(async (q) => {
        setQuality(q)
        start(true)
        const original = window.renderGame,
          times = []
        let prev
        window.renderGame = (...args) => {
          original(...args)
          const t = performance.now()
          if (prev) times.push(t - prev)
          prev = t
        }
        const startTime = performance.now()
        await new Promise((resolve) => {
          function play() {
            if (phase === 'aim') {
              const code = turn ? 'KeyL' : 'KeyA'
              if (!gesture.active) gesture.keyDown(code)
              if (time > 550) gesture.keyUp(code)
            }
            if (phase === 'end' || performance.now() - startTime > 8000) return resolve()
            requestAnimationFrame(play)
          }
          play()
        })
        const gl = document.querySelector('#arena').getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          duration: performance.now() - startTime,
          frames: times.length,
          fps: (1000 * times.length) / times.reduce((a, b) => a + b),
          p95: times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)],
          phase,
        }
      }, quality),
    )
    await page.close()
  }
})
