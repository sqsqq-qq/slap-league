const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(pathToFileURL(path.resolve('dist/slap.html')).href)
  await p.waitForSelector('#loading', { state: 'hidden' })
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [640, 360],
    [844, 390],
    [1366, 768],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    const issues = await p.evaluate(() => {
      const issues = []
      function inspect(route) {
        const controls = [
          ...document.querySelectorAll(
            'button,.health,.track,#brand,#tip,#task,#division,#record,h1,h2,.cash,.pick,.round,.stop,#opponent',
          ),
        ].filter((el) => el.offsetWidth)
        for (const c of controls) {
          const a = c.getBoundingClientRect()
          if (
            a.left < -0.2 ||
            a.right > innerWidth + 0.2 ||
            a.top < -0.2 ||
            a.bottom > innerHeight + 0.2
          )
            issues.push([route, c.id || c.className, 'offscreen'])
          for (const other of controls) {
            if (other === c || c.contains(other) || other.contains(c)) continue
            const b = other.getBoundingClientRect()
            if (
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
            )
              issues.push([route, c.id || c.className, other.id || other.className])
          }
        }
      }
      home()
      inspect('menu')
      leagueMap()
      inspect('map')
      setup()
      inspect('duel')
      shop()
      inspect('skins')
      upgrades()
      inspect('training')
      start()
      inspect('bout')
      return issues
    })
    assert.deepEqual(issues, [], width + 'x' + height + ' ' + JSON.stringify(issues))
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => {
    start()
    window.ext = $('arena').getContext('webgl2').getExtension('WEBGL_lose_context')
    ext.loseContext()
  })
  await p.waitForFunction(() => document.querySelector('#resume'))
  await p.click('#resume')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => hp[1] < max[1])
  assert.deepEqual(errors, [])
  console.log('Context loss recovered')
})
