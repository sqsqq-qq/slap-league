const assert = require('node:assert/strict')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const url = require('node:url').pathToFileURL(process.cwd() + '/dist/slap.html').href
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const load = async () => {
    await p.goto(url)
    await p.waitForSelector('#loading', { state: 'hidden' })
    await p.click('#league')
    await p.waitForTimeout(280)
  }
  await load()
  assert.equal(await p.innerText('#hint'), 'КАК БИТЬ')
  const snap = (n) => p.screenshot({ path: '.test/coach' + n + '.jpg' })
  await snap('intro')
  const c = await p.context().newCDPSession(p)
  const touch = (type, x, y) =>
    c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', 133, 442)
  await touch('touchMove', 28, 456)
  await p.waitForTimeout(270)
  await snap('full')
  assert.equal(await p.innerText('#hint'), 'ПОЛНЫЙ ЗАМАХ')
  await touch('touchMove', 296, 401)
  await touch('touchEnd')
  await p.waitForFunction(() => phase === 'hit', null, { timeout: 2000 })
  console.log('full touch', await p.evaluate(() => [damage, hp]))
  assert.equal(await p.evaluate(() => damage), 53)
  await load()
  assert.notEqual(await p.innerText('#hint'), 'КАК БИТЬ')
  const lose = (rank, remaining, coins = 100, power = 0, life = 0) =>
    p.evaluate(
      ([cups, left, coins, power, life]) => {
        Object.assign(data, { cups, level: 2, coins, power, life })
        start()
        hp = [0, left]
        finish(1)
      },
      [rank, remaining, coins, power, life],
    )
  await lose(0, 40)
  assert.equal(await p.locator('#advice').count(), 0)
  await lose(1, 38)
  await snap('loss')
  await p.click('#toShop')
  assert.equal(await p.locator('.suggested').getAttribute('id'), 'life')
  await p.click('#life')
  assert.equal(await p.evaluate(() => data.life), 1)
  await lose(2, 82)
  assert.match(await p.innerText('#advice'), /Сила/)
  await lose(3, 60, 0, 6, 5)
  assert.match(await p.innerText('#advice'), /Не хватает 235/)
  await lose(3, 60, 0, 6, 6)
  assert.equal(await p.locator('#advice').count(), 0)
  const [chances, hits] = await p.evaluate(() => [
    Array.from(
      { length: 20 },
      (_, i) =>
        Array.from(
          { length: 1000 },
          (_, j) => enemyStrike({ rank: Math.floor(i / 5), level: i % 5, attack: 30 }, j / 1000).tier,
        ).filter((t) => t >= 2).length,
    ),
    [0, 0.4, 0.82, 1.14, 1.6, 2, 2.4].map((d) => hitResult(swipeScore(20, d, 0), 0, 0).damage),
  ])
  for (const a of [chances, hits]) assert.ok(a.every((v, i) => !i || v > a[i - 1]))
  console.log({ chances, hits })
  assert.deepEqual(errors, [])
})
