require('fs').mkdirSync('.test', { recursive: true })
const { chromium } = require('playwright-core')
;(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 675 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(6000)
    await p.goto(require('url').pathToFileURL(process.cwd() + '/dist/slap.html').href)
    const click = (id) => p.click('#' + id)
    async function shot(key) {
      await p.waitForTimeout(300)
      await p.screenshot({ path: '.test/' + key + '.png' })
    }
    await p.waitForSelector('#loading', { state: 'hidden' })
    await shot('home')
    await click('league')
    await shot('desk')
    await click('pause')
    await click('exit')
    await click('shop')
    await shot('store')
    await click('back')
    await click('duel')
    await shot('duel')
    await p.setViewportSize({ width: 390, height: 844 })
    await shot('mobile')
    await click('back')
    await shot('small')
    await click('shop')
    await click('forward')
    await shot('smallshop')
    await click('train')
    await shot('train')
    await click('back')
    await click('sound')
    await shot('settings')
    await p.fill('#music', '64')
    await p.fill('#sfx', '22')
    await click('mute')
    await click('shake')
    await click('done')
    await p.reload()
    await p.waitForSelector('#loading', { state: 'hidden' })
    const result = await p.evaluate(() => {
      function check(ok, msg) {
        if (!ok) throw Error(msg)
      }
      check(data.music === 64 && data.sfx === 22 && data.mute && !data.shake, 'settings')
      window.requestAnimationFrame = () => {}
      const original = window.renderGame
      window.renderGame = () => {}
      function step() {
        tick(last + 50)
      }
      function tap(code, good) {
        document.dispatchEvent(new KeyboardEvent('keydown', { code }))
        if (good) for (let j = 0; j < 12; j++) step()
        document.dispatchEvent(new KeyboardEvent('keyup', { code }))
      }
      function move(i, good) {
        check(turn === i && phase === 'aim', 'turn')
        if (duo) {
          tap(i ? 'KeyA' : 'KeyL')
          check(!gesture.active, 'wrong key')
          tap(i ? 'KeyL' : 'KeyA', good)
        } else tap('Space', good)
        for (let j = 0; j < 7 && phase === 'aim'; j++) step()
        check(phase === 'hit', 'contact')
        for (let j = 0; j < 90 && !['aim', 'end'].includes(phase); j++) step()
      }
      $('duel').click()
      $('right0').click()
      check(pair[0] !== pair[1], 'selection')
      $('fight').click()
      const first = turn
      for (let n = 0; n < 2; n++) {
        check(turn === (first + n) % 2, 'starter')
        for (let j = 0; j < 12 && phase !== 'end'; j++) move(turn, turn === 1)
        check(scores[1] === n + 1, 'score')
        $('next').click()
      }
      check(!scores[1] && data.coins === 0, 'rematch')
      home()
      $('league').click()
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 12 && phase !== 'end'; j++) move(0, true)
        check(phase === 'end' && data.level === (i + 1) % 5, 'round' + i)
        if (i === 0) {
          $('toShop').click()
          $('skins').click()
          $('forward').click()
          $('buy').click()
          check(data.coins === 10 && data.skin === 1, 'purchase')
          $('forward').click()
          check($('buy').disabled, 'insufficient')
          home()
          $('league').click()
        } else if (i === 1) {
          $('toShop').click()
          $('power').click()
          $('life').click()
          check(data.power === 1 && data.life === 1, 'upgrade')
          home()
          $('league').click()
        } else $('next').click()
      }
      check(data.cups === 1 && data.daily === 5 && data.coins === 555, 'reward ' + data.coins)
      window.renderGame = original
      return data
    })
    console.log(result)
    await p.reload()
    await p.waitForSelector('#loading', { state: 'hidden' })
    console.log('saved', await p.evaluate(() => data))
    await click('duel')
    await click('left0')
    await click('right1')
    await shot('king')
    await click('left0')
    await click('right1')
    await shot('more')

    await click('fight')
    const key = await p.evaluate(() => (turn ? 'l' : 'a'))
    await p.keyboard.press(key)
    await p.waitForFunction(() => phase === 'aim' && hp.some((v) => v < 100), null, { timeout: 8500 })
    await p.keyboard.press(key === 'a' ? 'l' : 'a')
    await p.waitForFunction(() => phase === 'aim' && hp.every((v) => v < 100), null, { timeout: 8500 })
    await click('pause')
    await click('exit')
    await click('league')
    await p.keyboard.press('Space')
    await p.waitForFunction(() => phase === 'aim' && hp[0] < max[0] && hp[1] < max[1], null, {
      timeout: 11000,
    })
    if (await p.evaluate(() => data.coins !== 555)) throw Error('double credit')
    await click('sound')
    await click('mute')
    await click('done')
    console.log(await p.evaluate(() => [audio.state, fx.gain.value, bgm.gain.value, hp]))
    await p.setViewportSize({ width: 844, height: 390 })
    await shot('wide')
    await click('pause')
    await click('exit')
    await shot('widehome')

    if (errors.length) throw Error(errors.join(','))
  } finally {
    await b.close()
  }
})()
