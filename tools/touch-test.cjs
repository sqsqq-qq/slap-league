const assert = require('node:assert/strict')
const fs = require('node:fs')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const url = 'https://appassets.androidplatform.net/index.html'
  const body = fs.readFileSync('android/assets/index.html')
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (r) =>
    r.request().url() === url ? r.fulfill({ contentType: 'text/html', body }) : r.abort(),
  )
  const c = await p.context().newCDPSession(p)
  const touch = (type, x, y) =>
    c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  async function load() {
    await p.goto(url)
    await p.waitForSelector('#loading', { state: 'hidden' })
    assert.deepEqual(
      await p.evaluate(() => {
        window.requestAnimationFrame = () => {}
        Math.random = () => 0.999
        Object.assign(data, { cups: 3, level: 4, power: 0, life: 0 })
        start()
        return [platform.target, platform.adsEnabled]
      }),
      ['android', false],
    )
    await p.waitForTimeout(120)
  }
  const tickN = (n) =>
    p.evaluate((n) => {
      for (let i = 0; i < n; i++) tick(last + 33)
    }, n)
  async function swipe() {
    await touch('touchStart', 85, 353)
    await touch('touchMove', 20, 378)
    await tickN(6)
    await touch('touchMove', 330, 313)
    await touch('touchEnd')
    await tickN(8)
  }
  await load()
  const initial = await p.evaluate(() => max[1])
  await p.evaluate(() => {
    androidPause()
    androidResume()
  })
  await p.tap('#learn')
  await swipe()
  assert.deepEqual(await p.evaluate(() => [phase, hp, combo[0]]), ['aim', [100, initial], 0])
  for (const [i, remaining] of [56, 34, 23, 12, 1, 1].entries()) {
    await swipe()
    assert.deepEqual(await p.evaluate(() => [phase, perfect, combo[0]]), ['hit', true, i + 1])
    await p.evaluate(() => {
      for (let j = 0; j < 125 && !['aim', 'end'].includes(phase); j++) tick(last + 33)
    })
    assert.equal(await p.evaluate(() => hp[0]), remaining)
    if (i === 0) {
      const saved = await p.evaluate(() => [hp, combo[0]])
      await load()
      assert.deepEqual(await p.evaluate(() => [hp, combo[0]]), saved)
    }
  }
  assert.deepEqual(await p.evaluate(() => [phase, hp, revived, data.cups]), ['end', [1, 0], false, 4])
  await p.evaluate(() => {
    start()
    hp[0] = 53
    ready()
    home()
    shop()
    upgrades()
    $('life').click()
    start()
  })
  assert.deepEqual(await p.evaluate(() => [hp[0], max[0]]), [68, 115])
  // Horizontal swipe: score 47, tier 2, 29 damage. Aim up 40 px: score 56, tier 3, 35 damage.
  // Both players must get identical results from mirrored gestures.
  for (const [endY, remainingHP] of [[390, 71], [350, 65]]) {
    await p.evaluate(() => {
      home()
      start(true)
    })
    for (const side of [1, 0]) {
      assert.equal(await p.evaluate(() => turn), side)
      await touch('touchStart', side ? 310 : 80, 390)
      await touch('touchMove', side ? 65 : 325, endY)
      await touch('touchEnd')
      await tickN(29)
      assert.equal(await p.evaluate((i) => hp[1 - i], side), remainingHP)
    }
  }
  assert.deepEqual(errors, [])
  console.log('PASS Android payload in Edge, practice, restart, six swipes vs King, 1 HP left')
})
