const fs = require('node:fs')
const assert = require('node:assert/strict')
const { unzipSync } = require('fflate')
const browser = require('./browser.cjs')
const mockYa = `window.YaGames={init:async()=>({
 environment:{i18n:{lang:'ru'}},
 features:{LoadingAPI:{ready:()=>calls.push('ready')},GameplayAPI:{start:()=>calls.push('start'),stop:()=>calls.push('stop')}},
 on:(event,fn)=>handlers[event]=fn,
 adv:{showRewardedVideo:({callbacks:c})=>{
 calls.push('video')
 setTimeout(()=>{if(outcome==='grant'){c.onRewarded();c.onRewarded()}if(outcome==='fail')c.onError();else c.onClose()},100)
 }}
})}`
const mockVK = `window.slapBridge={subscribe:fn=>{handlers.game_api_pause=()=>fn({detail:{type:'VKWebAppViewHide'}});handlers.game_api_resume=()=>fn({detail:{type:'VKWebAppViewRestore'}})},
 send:async(type,params)=>{
 if(type==='VKWebAppInit')calls.push('ready')
 if(type==='VKWebAppShowNativeAds'){
 calls.push('video')
 await new Promise(resolve=>setTimeout(resolve,100))
 if(outcome==='fail')throw Error('offline')
 return {result:outcome==='grant'}
 }
 return {result:true}
 }}`
async function verify(b, target, flat = false) {
  const zip = unzipSync(fs.readFileSync('release/' + target + '.zip'))
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(7500)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    const type = {
      js: 'application/javascript',
      css: 'text/css',
      html: 'text/html',
      woff2: 'font/woff2',
      png: 'image/png',
      webp: 'image/webp',
    }[file.split('.').pop()]
    const body = file === 'sdk.js' ? mockYa : file === 'bridge.js' ? mockVK : zip[file]
    return body ? route.fulfill({ contentType: type, body: Buffer.from(body) }) : route.abort()
  })
  await p.addInitScript(() => {
    window.calls = []
    window.handlers = {}
    window.outcome = 'grant'
    localStorage.setItem(
      'slap.league.v1',
      JSON.stringify({ coins: -1, level: 7, owned: 3, skin: 11, life: null, music: 300 }),
    )
  })
  await p.goto('https://slap.test/index.html')
  await p.waitForSelector('#loading', { state: 'hidden' })
  assert.deepEqual(
    await p.evaluate(() => [
      calls,
      data.level,
      data.skin,
      data.coins,
      data.life,
      data.music,
      data.owned,
    ]),
    [['ready'], 0, 0, 0, 0, 28, [0]],
  )
  await p.click('#league')
  await p.evaluate(() => handlers.game_api_pause())
  const stamp = await p.evaluate(() => time)
  await p.keyboard.press('Space')
  await p.waitForTimeout(140)
  assert.deepEqual(await p.evaluate(() => [phase, time, audio.state]), ['aim', stamp, 'suspended'])
  await p.evaluate(() => handlers.game_api_resume())
  await p.waitForFunction((t) => time > t, stamp)
  if (flat) await p.screenshot({ path: '.test/flat.png' })
  await p.click('#pause')
  await p.click('#resume')
  await p.waitForTimeout(130)
  if (target === 'yandex')
    assert.deepEqual(await p.evaluate(() => calls), [
      'ready',
      'start',
      'stop',
      'start',
      'stop',
      'start',
    ])
  for (const outcome of ['grant', 'skip', 'fail']) {
    await p.evaluate((result) => {
      window.outcome = result
      finish(0)
    }, outcome)
    const old = await p.evaluate(() => data.coins)
    await p.click('#reward')
    await p.waitForFunction(() => !platform.video)
    assert.equal(await p.evaluate(() => data.coins), old + (outcome === 'grant' ? 90 : 0))
    await p.click('#next')
  }
  assert.equal(await p.evaluate(() => calls.filter((x) => x === 'video').length), 3)
  // Exercise an actual knockout, delayed ad close, duplicate callbacks and a second knockout.
  for (const outcome of ['skip', 'fail', 'grant']) {
    const old = await p.evaluate((result) => {
      window.outcome = result
      data.life = 3
      start()
      hp[0] = 1
      hp[1] = 27
      combo[0] = 2
      actor = 1
      damage = 25
      impact()
      time = 940
      return data.coins
    }, outcome)
    await p.waitForSelector('#reward')
    if (outcome === 'grant' && target === 'yandex' && !flat)
      await p.screenshot({ path: '.test/recovery.png' })
    await p.click('#reward')
    await p.waitForFunction(() => !platform.video)
    assert.equal(await p.evaluate(() => data.coins), old)
    if (outcome === 'grant') {
      assert.deepEqual(await p.evaluate(() => [phase, hp, combo[0], turn, revived]), [
        'aim',
        [44, 27],
        0,
        0,
        true,
      ])
      await p.evaluate(() => {
        actor = 1
        damage = 50
        impact()
        time = 940
      })
      await p.waitForFunction(() => phase === 'end')
      assert.equal(await p.locator('#reward').count(), 0)
    } else {
      assert.deepEqual(await p.evaluate(() => [phase, hp]), ['end', [0, 27]])
      await p.click('#next')
    }
    assert.equal(await p.evaluate(() => data.coins), old + 35)
    await p.click('#next')
  }
  await p.evaluate(() => {
    window.outcome = 'grant'
    hp[0] = 0
    hp[1] = 1
    lastChance()
  })
  await p.click('#reward')
  await p.waitForFunction(() => phase === 'aim')
  const baseline = await p.evaluate(() => {
    strike(100)
    return data.coins
  })
  await p.waitForFunction(() => phase === 'end')
  assert.equal(await p.locator('#reward').count(), 0)
  assert.equal(await p.evaluate(() => data.coins), baseline + 165)
  await p.evaluate(() => {
    start(true)
    actor = 1
    damage = 125
    impact()
    time = 940
  })
  await p.waitForFunction(() => phase === 'end')
  assert.equal(await p.locator('#reward').count(), 0)

  assert.deepEqual(errors, [])
  await p.close()
  console.log('PASS', target, flat ? 'no WebGL' : 'WebGL')
}
;(async () => {
  await browser(async (b) => {
    await verify(b, 'yandex')
    await verify(b, 'vk')
  })
  await browser((b) => verify(b, 'yandex', true), ['--disable-webgl'])
})()
