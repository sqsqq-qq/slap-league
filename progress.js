const leagues = ['Улица', 'Район', 'Город', 'Легенды']
const saveKey = 'slap.league.v1'
function readSave() {
  const defaults = {
    learnedSwing: false,
    quality: 0,
    level: 0,
    power: 0,
    life: 0,
    coins: 0,
    mute: false,
    cups: 0,
    owned: [0],
    skin: 0,
    music: 28,
    sfx: 75,
    shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    day: '',
    daily: 0,
    wins: 0,
    streak: 0,
    best: 0,
  }
  let raw
  try {
    raw = JSON.parse(platform.storage.read(saveKey))
  } catch {}
  if (!raw || typeof raw !== 'object') return defaults
  const bounds = { quality: 3, level: 4, power: 6, life: 6, daily: 5, music: 100, sfx: 100, skin: 5 }
  for (const [key, value] of Object.entries(defaults)) {
    const input = raw[key]
    if (
      typeof value === 'number' &&
      Number.isSafeInteger(input) &&
      input >= 0 &&
      input <= (bounds[key] ?? 1e9)
    )
      defaults[key] = input
    if (typeof value === 'boolean' && typeof input === 'boolean') defaults[key] = input
  }
  if (typeof raw.day === 'string') defaults.day = raw.day
  if (Array.isArray(raw.owned))
    defaults.owned = [
      ...new Set([0, ...raw.owned.filter((v) => Number.isInteger(v) && v >= 0 && v < 6)]),
    ]
  if (!defaults.owned.includes(defaults.skin)) defaults.skin = 0
  return defaults
}
const data = readSave()
const league = () => Math.min(data.cups, leagues.length - 1)
const opponents = [
  [78, 105, 116, 135, 165],
  [138, 150, 161, 174, 220],
  [188, 208, 229, 248, 285],
  [246, 263, 277, 286, 295],
]
function rules(two) {
  const rank = league(),
    level = data.level
  if (two) return { health: [100, 100], attack: 0 }
  return {
    health: [100 + data.life * 15, opponents[rank][level]],
    rank,
    level,
    attack: [
      [12, 14, 15, 16, 18],
      [15, 16, 17, 18, 26],
      [21, 23, 25, 28, 33],
      [28, 31, 34, 36, 38],
    ][rank][level],
  }
}
const maxPull = 2.4
function swipeScore(speed, pull, error) {
  const momentum = Math.min(1, Math.max(0, speed) / 16)
  const back = Math.min(maxPull, Math.max(0, pull))
  const wind = 26 * Math.min(1, back / 0.82) + (18 * Math.max(0, back - 0.82)) / (maxPull - 0.82)
  return Math.max(12, Math.round(20 + 36 * momentum + wind - Math.max(0, error - 0.18) * 50))
}
function hitResult(score, previous, power) {
  const tier = score >= 82 ? 4 : score >= 56 ? 3 : score >= 33 ? 2 : score > 0 ? 1 : 0
  const combo = tier === 4 ? previous + 1 : 0
  return {
    combo,
    damage:
      [0, 13, 25, 35, 44][tier] +
      power * [0, 2, 3, 4, 5][tier] +
      (combo >= 2 ? 10 : 0) +
      (tier === 4
        ? Math.round((score - 82) / 2)
        : tier === 3
          ? Math.floor((score - 56) / 3)
          : tier === 2
            ? Math.floor((score - 33) / 3)
            : 0),
  }
}
function enemyStrike(battle, roll, combo = 0, guard = false) {
  const difficulty = battle.rank * 5 + battle.level
  const weak = 0.32 - 0.012 * difficulty,
    strong = 0.14 + 0.016 * difficulty,
    perfect = 0.035 + 0.009 * difficulty
  const tier = roll < weak ? 0 : roll < 1 - strong - perfect ? 1 : roll < 1 - perfect ? 2 : 3
  const raw = [Math.round(battle.attack * 0.7), battle.attack, battle.attack + 4, battle.attack + 6][
    tier
  ]
  const reduced = Math.floor((raw * (100 - guardPercent(combo))) / 100)
  return { tier, damage: guard ? Math.floor(reduced * 0.7) : reduced }
}
function guardPercent(combo) {
  return combo >= 3 ? 75 : combo === 2 ? 50 : 0
}
function upgradeCost(step) {
  return 70 + step * 40
}
function prizeFor(win, rank, level) {
  return win ? 90 + level * 25 + rank * 15 : 35
}
function recoveryHP(total) {
  return Math.ceil(total * 0.3)
}
