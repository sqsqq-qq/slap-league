const assert = require('node:assert/strict')
const source = require('fs').readFileSync('progress.js', 'utf8')
const { data, rules, swipeScore, hitResult, enemyStrike, upgradeCost, prizeFor, recoveryHP } =
  new Function(
    'matchMedia',
    source + ';return {data,rules,swipeScore,hitResult,enemyStrike,upgradeCost,prizeFor,recoveryHP}',
  )(() => ({ matches: false }))
let count = 0
for (let cups = 0; cups < 4; cups++)
  for (let level = 0; level < 5; level++)
    for (let power = 0; power <= 6; power++)
      for (let life = 0; life <= 6; life++) {
        Object.assign(data, { cups, level, power, life })
        const b = rules(false)
        let [hp, other] = b.health,
          combo = 0
        assert.deepEqual(rules(true).health, [100, 100])
        assert.equal(hp, 100 + 15 * life)
        assert.equal(recoveryHP(hp), Math.ceil(hp * 0.3))
        assert.equal(hitResult(0, 3, power).damage, 0)
        for (let score = 1; score <= 100; score++)
          assert.ok(hitResult(score, 1, power).damage >= hitResult(score - 1, 1, power).damage)
        for (let i = 0; i < 100; i++) {
          const strike = enemyStrike(b, i / 100, 0)
          assert.ok(strike.damage <= b.attack + 6)
          assert.ok(enemyStrike(b, i / 100, 0, true).damage < strike.damage)
        }
        while (other > 0) {
          const attack = hitResult(swipeScore(20, 0.82, 0), combo, power)
          combo = attack.combo
          other -= attack.damage
          if (other > 0) hp -= enemyStrike(b, 0.999999, combo).damage
          assert.ok(hp > 0)
        }
        if (power === 0 && life === 0 && level === 4)
          console.log('King', cups + 1, 'perfect hits', combo, 'HP left', hp)
        if (power === 0 && life === 0 && cups === 1 && level === 3)
          assert.ok(
            Math.ceil(b.health[1] / hitResult(56, 0, 0).damage) === 5 &&
              4 * enemyStrike(b, 0.99999).damage < 100,
          )
        count++
      }
assert.equal(
  Array.from({ length: 6 }, (_, i) => upgradeCost(i)).reduce((a, b) => a + b),
  1020,
)
console.log('PASS', count, 'perfect sequences, maximum opposing damage, no defense input or revival')
let seed = 52383
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function simulate(b, profile) {
  let [mine, theirs] = b.health,
    combo = 0
  for (let i = 0; i < 80; i++) {
    const [speed, draw, error, miss, dodge] = profile
    const score =
      random() < miss
        ? 0
        : swipeScore(speed * (0.45 + random()), draw * (0.35 + random()), error * random())
    const hit = hitResult(score, combo, data.power)
    combo = hit.combo
    theirs -= hit.damage
    if (theirs <= 0) return 1
    mine -= enemyStrike(b, random(), combo, random() < dodge).damage
    if (mine <= 0) return 0
  }
  throw Error('stall')
}
for (const profile of [
  [14, 0.42, 0.6, 0.12, 0.15],
  [18, 0.7, 0.5, 0.06, 0.45],
  [22, 0.9, 0.4, 0.03, 0.75],
]) {
  Object.assign(data, { life: 0, power: 0, coins: 0 })
  console.log('speed / pull / error / miss / dodge', profile.join(' / '))
  for (data.cups = 0; data.cups < 4; data.cups++) {
    const row = []
    for (data.level = 0; data.level < 5; data.level++) {
      while (true) {
        const key = data.power <= data.life ? 'power' : 'life',
          cost = upgradeCost(data[key])
        if (data[key] >= 6 || data.coins < cost + 350) break
        data.coins -= cost
        data[key]++
      }
      const b = rules(false)
      let wins = 0
      for (let i = 0; i < 10000; i++) wins += simulate(b, profile)
      row.push((wins / 100).toFixed(1))
      data.coins += prizeFor(true, data.cups, data.level)
    }
    console.log('League', data.cups + 1, 'P/H', data.power, data.life, 'wins %', row.join(' '))
  }
}
