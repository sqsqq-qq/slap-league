const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage({ viewport: { width: 1080, height: 675 } })
  await p.goto(pathToFileURL(process.cwd() + '/dist/slap.html').href)
  await p.waitForSelector('#loading', { state: 'hidden' })
  await p.click('#openMap')
  assert.equal(
    await p
      .locator('.stop.current')
      .innerText()
      .then((x) => x.split('\n')[0]),
    'Улица',
  )
  await p.click('#continueLeague')
  await p.evaluate(() => {
    data.level = 4
    finish(0)
  })
  await p.click('#next')
  await p.waitForSelector('#route')
  assert.equal(await p.locator('.passed').count(), 1)
  await p.reload()
  await p.click('#openMap')
  assert.match(await p.locator('.stop.current').innerText(), /Район/)
  await p.screenshot({ path: 'dist/map.png' })
  await p.setViewportSize({ width: 360, height: 800 })
  await p.screenshot({ path: '.test/route.png' })
  await p.click('#continueLeague')
  await p.waitForTimeout(300)
  await p.screenshot({ path: '.test/zone.png' })
  await p.evaluate(() => {
    for (const two of [false, true])
      for (const rank of [0, 1, 2, 3])
        for (const level of [0, 1, 2, 3, 4]) {
          Object.assign(data, { cups: rank, level })
          start(two)
          if (!document.getElementById('guide') || document.getElementById('meter'))
            throw Error('old controls')
          strike(100)
          if (!perfect || damage !== 53) throw Error('strike')
        }
  })
  console.log('PASS route, progression, 40 encounters')
})
