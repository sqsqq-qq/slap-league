const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
require('./browser.cjs')(async (b) => {
  const p = await b.newPage()
  await p.goto(pathToFileURL(process.cwd() + '/dist/slap.html').href)
  await p.waitForSelector('#loading', { state: 'hidden' })
  console.log(
    await p.evaluate(() => {
      const assert = (ok, m) => {
        if (!ok) throw new Error(m)
      }
      window.requestAnimationFrame = () => {}
      window.renderGame = window.drawArena = () => {}
      Math.random = () => 0.999
      function play(accurate) {
        start()
        let attacks = 0
        for (let i = 0; i < 1000 && phase !== 'end'; i++) {
          if (phase === 'aim') {
            attacks++
            strike(accurate ? 100 : 17)
          }
          tick(last + 33)
        }
        assert(phase === 'end', 'stalled')
        return attacks
      }
      const results = []
      for (let n = 0; n < 4; n++) {
        let turns = 0
        for (let j = 0; j < 5; j++) {
          turns += play(true)
          assert(hp[0] > 0 && data.level === (j + 1) % 5, 'unwinnable ' + n + ' ' + j)
        }
        assert(data.cups === n + 1, 'cup')
        shop()
        upgrades()
        for (let i = 0; i < 6; i++) for (const key of ['power', 'life']) $(key).click()
        results.push([n + 1, turns, data.power, data.life, data.coins])
      }
      assert(data.wins === 20 && data.daily === 5 && data.power === 6 && data.life === 6, 'progress')
      data.level = 4
      data.power = 0
      data.life = 0
      const c = data.coins
      play(false)
      assert(
        !$('reward') && !hp[0] && data.level === 4 && data.streak === 0 && data.coins === c + 35,
        'no simulated reward',
      )
      const kings = []
      for (let rank = 0; rank < 4; rank++) {
        Object.assign(data, { cups: rank, level: 0, power: 0, life: 0 })
        for (let i = 0; i < 5; i++) {
          const turns = play(true)
          assert(!revived && hp[0] > 0 && !hp[1] && combo[0] === turns, 'perfect run ' + rank + '/' + i)
          if (i === 4) kings.push([rank + 1, turns, hp[0]])
        }
        assert(data.cups === rank + 1, 'missing cup')
      }
      return { results, kings }
    }),
  )
})
