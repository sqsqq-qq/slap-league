const $ = (id) => document.getElementById(id)
const roster = ['МАКС', 'РЫЖИЙ', 'ФАНК', 'ДЕД ГРОМ', 'СКАЛА', 'КОРОЛЬ']
const prices = [0, 80, 150, 240, 325, 500]
let battle,
  revived = false,
  guarded = false,
  enemyTier = 0,
  record = false

const roundKey = 'slap.checkpoint.v2'
function checkpoint(value) {
  try {
    platform.storage.write(roundKey, JSON.stringify(value))
  } catch {}
}
function readRound() {
  try {
    const c = JSON.parse(platform.storage.read(roundKey))
    const limits = rules(false).health
    if (
      c &&
      c.cups === data.cups &&
      c.level === data.level &&
      Array.isArray(c.hp) &&
      c.hp.length === 2 &&
      c.hp.every((v, i) => Number.isInteger(v) && v > 0 && v <= limits[i]) &&
      Number.isInteger(c.combo) &&
      c.combo >= 0 &&
      c.combo < 10 &&
      typeof c.revived === 'boolean'
    )
      return c
  } catch {}
}
const dayKey = () => new Date().toDateString()
function save() {
  if (data.day !== dayKey()) {
    data.daily = 0
    data.day = dayKey()
  }
  try {
    platform.storage.write(saveKey, JSON.stringify(data))
  } catch {
    $('warning').hidden = false
  }
  $('money').textContent = data.coins
  $('division').textContent = leagues[league()]
  $('record').textContent = 'Кубки ' + data.cups + '   /   Серия побед ' + data.best
  $('level').textContent = 'БОЙ ' + (data.level + 1) + '/5'
  if (mode === 'home' && readRound()) $('level').textContent = 'ДОИГРАТЬ'
  $('task').innerHTML =
    data.daily === 5
      ? 'Цель дня выполнена · +75 монет'
      : 'Сегодня в цель · ' + data.daily + '/5 <b>+75 ★</b>'
}
let hp,
  max,
  phase,
  time = 0,
  damage,
  perfect,
  actor,
  last = 0,
  mode = 'home',
  duo = false,
  turn = 0
let scores = [0, 0],
  pair = [0, 1],
  starter = 0,
  bonus = 0,
  selected = 0,
  combo = [0, 0]
let audio,
  fx,
  bgm,
  beat = 0
const noiseBuffers = new Map()
function mix() {
  if (!audio) return
  fx.gain.value = data.mute ? 0 : data.sfx / 100
  bgm.gain.value = data.mute ? 0 : data.music / 100
}
function note(freq, duration, noise = false, bus = fx, volume = 0.34, at = 0, end = 0.5) {
  if (!audio || data.mute || platform.blocked || document.hidden) return
  const gain = audio.createGain(),
    t = audio.currentTime + at
  let src
  if (noise) {
    src = audio.createBufferSource()
    if (!noiseBuffers.has(duration)) {
      const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * duration), audio.sampleRate)
      const samples = buffer.getChannelData(0)
      let low = 0
      for (let j = 0; j < samples.length; j++) {
        const v = Math.random() * 2 - 1
        low += 0.17 * (v - low)
        samples[j] = duration > 0.1 ? low * 1.72 : v - low
      }
      noiseBuffers.set(duration, buffer)
    }
    src.buffer = noiseBuffers.get(duration)
  } else {
    src = audio.createOscillator()
    src.frequency.setValueAtTime(freq, t)
    src.frequency.exponentialRampToValueAtTime(freq * end, t + duration)
  }
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  src.connect(gain).connect(bus)
  src.start(t)
  src.stop(t + duration)
}
function musicLoop() {
  if (document.hidden || data.mute || !data.music) return
  const root = [110, 87.31, 130.81, 98][Math.floor(beat / 8) % 4]
  if (beat % 2 === 0) note(155, 0.38, false, bgm, 0.46, 0, 0.24)
  if (beat % 4 === 2) note(1, 0.21, true, bgm, 0.15)
  note(1, 0.06, true, bgm, 0.032)
  note(root * [1, 1, 1, 2, 1, 1.5, 2, 1.5][beat % 8], 0.44, false, bgm, 0.29, 0, 1)
  if (beat % 4 === 1) note(root * 4, 0.58, false, bgm, 0.072, 0.045, 1)
  beat++
}
function unlock() {
  if (!window.AudioContext || platform.blocked) return
  if (!audio) {
    try {
      audio = new AudioContext()
    } catch {
      return
    }
    fx = audio.createGain()
    fx.connect(audio.destination)
    bgm = audio.createGain()
    bgm.connect(audio.destination)
    mix()
    musicLoop()
    setInterval(musicLoop, 268)
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
document.addEventListener('pointerdown', unlock)
document.addEventListener('click', (e) => {
  if (e.target.closest('button')) {
    unlock()
    note(610, 0.105)
  }
})
function modal(html) {
  gesture.cancel()
  $('content').innerHTML = html
  if (!$('panel').open) $('panel').showModal()
  platform.sync()
}
function settings(after = () => $('panel').close()) {
  const slider = (key, label) => `<label>${label}<output id="${key}Val">${data[key]}%</output>
 <input id="${key}" type="range" min="0" max="100" value="${data[key]}"></label>`
  modal(`<h2 id="heading">НАСТРОЙКИ</h2>${slider('music', 'Музыка')}${slider('sfx', 'Эффекты')}
 <label>Выключить звук<input id="mute" type="checkbox" ${data.mute ? 'checked' : ''}></label>
 <label>Тряска камеры<input id="shake" type="checkbox" ${data.shake ? 'checked' : ''}></label>
 <label>Графика<select id="quality"><option value="0">Авто</option><option value="1">Низкая</option><option value="2">Средняя</option><option value="3">Высокая</option></select></label>
 <button class="gold" id="done">ГОТОВО</button>`)
  for (const key of ['music', 'sfx', 'mute', 'shake']) {
    const input = $(key)
    input.oninput = () => {
      unlock()
      if (input.type === 'range') {
        data[key] = +input.value
        $(key + 'Val').value = data[key] + '%'
      } else data[key] = input.checked
      mix()
      save()
    }
  }
  $('sfx').onchange = () => note(350, 0.35)
  $('quality').value = data.quality
  $('quality').onchange = () => {
    data.quality = +$('quality').value
    window.setQuality?.(data.quality)
    save()
    renderGame(phase, time, actor, false, perfect, 0, false)
  }
  $('done').onclick = after
}
function screen(id) {
  gesture.leave()
  mode = id
  document.body.dataset.screen = id
  $('panel').close()
  $('callout').textContent = ''
  phase = 'idle'
  time = 0
  actor = 0
  perfect = false
  if (id !== 'bout') platform.sync()
  save()
}
function home() {
  screen('home')
  drawArena([data.skin, data.skin === 1 ? 0 : 1])
}
function shop() {
  screen('store')
  selected = data.skin
  showSkin()
}
function showSkin() {
  $('skins').classList.add('active')
  $('train').classList.remove('active')
  drawArena([selected])
  const has = data.owned.includes(selected),
    on = data.skin === selected,
    price = prices[selected]
  $('stock').innerHTML =
    `<div class="picker"><button id="prev" aria-label="Предыдущий боец">‹</button><button id="forward" aria-label="Следующий боец">›</button></div>
 <div class="bottom"><h2>${roster[selected]}</h2><p>${selected + 1} / 6 · Облик для турнира</p>
 <button id="buy" class="gold" ${on || (!has && data.coins < price) ? 'disabled' : ''}>${on ? 'ВЫБРАН' : has ? 'ВЫБРАТЬ' : data.coins < price ? 'НЕ ХВАТАЕТ ' + (price - data.coins) + ' ★' : 'КУПИТЬ ЗА ' + price + ' ★'}</button>
 ${!has && data.coins < price ? '<div class="cost">Цена ' + price + ' ★</div>' : ''}</div>`
  $('prev').onclick = () => {
    selected = (selected + 5) % 6
    showSkin()
  }
  $('forward').onclick = () => {
    selected = (selected + 1) % 6
    showSkin()
  }
  $('buy').onclick = () => {
    if (!has) {
      if (!platform.purchases.spendCoins(data, price)) return
      data.owned.push(selected)
    }
    data.skin = selected
    save()
    note(890, 0.4)
    showSkin()
  }
}
function upgrades() {
  $('skins').classList.remove('active')
  $('train').classList.add('active')
  drawArena([data.skin])
  $('stock').innerHTML =
    '<div class="training"><h2>ПОДГОТОВКА</h2><p>Бонусы действуют только в турнире</p>' +
    ['power', 'life']
      .map((key, i) => {
        const cost = upgradeCost(data[key])
        return `<button id="${key}" class="buy" ${cost > data.coins || data[key] >= 6 ? 'disabled' : ''}><span>${data[key] >= 6 ? 'МАКС' : cost + ' ★'}</span>${i ? 'Здоровье' : 'Сила'}<br><small>${i ? 100 + 15 * data.life + ' ОЗ' : 'Макс. удар ' + (53 + 5 * data.power)}${data[key] < 6 ? (i ? ' → ' + (115 + 15 * data.life) : ' → ' + (58 + 5 * data.power)) : ''} · ур. ${data[key]}/6</small></button>`
      })
      .join('') +
    '<p>Сила даёт от +2 до +5 за уровень. Чем точнее удар, тем больше бонус.</p></div>'
  for (const key of ['power', 'life'])
    $(key).onclick = () => {
      const cost = upgradeCost(data[key])
      if (data[key] >= 6 || !platform.purchases.spendCoins(data, cost)) return
      const saved = key === 'life' && readRound()
      data[key]++
      if (saved) {
        saved.hp[0] += 15
        checkpoint(saved)
      }
      save()
      note(800, 0.36)
      upgrades()
    }
}
function setup() {
  screen('setup')
  drawArena(pair)
  $('selectors').innerHTML = pair
    .map(
      (n, i) => `<div>ИГРОК ${i + 1} · ${i ? 'L' : 'A'}
 <div class="pick"><button id="left${i}" aria-label="Предыдущий боец игрока ${i + 1}">‹</button>${roster[n]}<button id="right${i}" aria-label="Следующий боец игрока ${i + 1}">›</button></div></div>`,
    )
    .join('')
  pair.forEach((_, i) => {
    function change(step) {
      do {
        pair[i] = (pair[i] + step + 6) % 6
      } while (pair[i] === pair[1 - i])
      setup()
    }
    $('left' + i).onclick = () => change(-1)
    $('right' + i).onclick = () => change(1)
  })
}
function health() {
  hp.forEach((v, i) => {
    $('hp' + i).textContent = v + ' / ' + max[i]
    $('bar' + i).style.width = (v / max[i]) * 100 + '%'
  })
}
function ready(i = 0) {
  turn = i
  phase = 'aim'
  time = 0

  guarded = false
  gesture.reset()
  actor = i
  platform.sync()
  $('hint').textContent =
    (duo ? 'ИГРОК ' + (i + 1) : 'ТВОЙ ХОД') + (combo[i] ? ' · СЕРИЯ ' + combo[i] : '')
  $('motion').textContent = i ? '←  ПРОВЕДИ ВЛЕВО' : 'ПРОВЕДИ ВПРАВО  →'
  $('motion').className = i ? 'reverse' : ''
  const touch = matchMedia('(pointer:coarse)').matches
  $('tip').textContent = touch
    ? 'Отведи ладонь назад и резко проведи к цели'
    : duo
      ? 'Зажми и отпусти ' + (turn ? 'L' : 'A') + ' или проведи мышью'
      : 'Сделай замах мышью или зажми и отпусти пробел'
  if (!duo) checkpoint({ cups: data.cups, level: data.level, hp, combo: combo[0], revived })
  gesture.draw()
}
function start(two = false, again = false) {
  screen('bout')
  duo = two
  if (!again) {
    scores = [0, 0]
    starter = duo ? Math.floor(Math.random() * 2) : 0
  }
  combo = [0, 0]
  bonus = 0
  record = false
  battle = rules(duo)

  revived = false
  const opponent = data.level + 1
  const fighters = duo ? pair : [data.skin, opponent]
  $('me').textContent = duo ? 'ИГРОК 1' : 'ТЫ'
  $('name').textContent = duo ? 'ИГРОК 2' : roster[opponent]
  $('round').textContent = duo ? scores.join(' : ') : 'БОЙ ' + opponent + ' / 5'
  $('dots').innerHTML = duo
    ? 'ДО 2'
    : roster
        .slice(1)
        .map((_, i) => '<i class="' + (i <= data.level ? 'on' : '') + '"></i>')
        .join('')
  max = battle.health
  hp = max.slice()
  const saved = !duo && readRound()
  if (saved) {
    hp = saved.hp
    combo[0] = saved.combo
    revived = saved.revived
  }
  drawArena(fighters)
  health()
  ready(duo ? (starter + scores[0] + scores[1]) % 2 : 0)
}
function strike(score) {
  if (
    platform.blocked ||
    mode !== 'bout' ||
    phase !== 'aim' ||
    $('panel').open ||
    !Number.isFinite(score)
  )
    return
  const hit = hitResult(score, combo[turn], duo ? 0 : data.power)
  if (score > 0 && !data.learnedSwing) {
    data.learnedSwing = true
    save()
  }
  perfect = hit.combo > 0
  combo[turn] = hit.combo
  damage = hit.damage
  actor = turn
  $('hint').textContent = perfect
    ? hit.combo >= 2
      ? 'СЕРИЯ · +10'
      : 'В ТОЧКУ!'
    : damage
      ? 'ЕСТЬ КОНТАКТ'
      : 'МИМО'
  $('motion').textContent = damage ? 'СИЛА · ' + score + ' / 100' : 'ПРОМАХ'
  $('tip').textContent =
    perfect && hit.combo >= 2 && !duo
      ? 'Защита серии ' + guardPercent(hit.combo) + '%'
      : score >= 82
        ? 'Отличный замах!'
        : 'Для серии замахнись дальше и проведи быстрее'
  impact()
}
function swing(i) {
  actor = i
  phase = 'swing'
  time = 0
  $('hint').textContent = roster[data.level + 1]
  $('motion').textContent = ['СЛАБЫЙ', 'ОБЫЧНЫЙ', 'СИЛЬНЫЙ', 'ТОЧНЫЙ'][enemyTier] + ' УДАР'
  $('tip').textContent = guarded ? 'Уклон сработал' : ''
  note(260, 0.16, true)
}
function impact() {
  phase = 'hit'
  time = 0
  const target = 1 - actor
  hp[target] = Math.max(0, hp[target] - damage)
  health()
  if (!duo && !actor && perfect) {
    if (data.day !== dayKey()) {
      data.daily = 0
      data.day = dayKey()
    }
    if (data.daily < 5 && ++data.daily === 5) {
      data.coins += 75
      bonus = 75
    }
    save()
  }
  if (!damage) {
    $('callout').textContent = 'МИМО'
    $('callout').style.color = '#fff1cf'
    note(240, 0.18)
    return
  }
  note(181, 0.23, false, fx, 0.48, 0, 0.26)
  note(0, 0.19, true, fx, 0.6)
  note(0, 0.08, true, fx, 0.21, 0.012)
  if (perfect) note(92, 0.55)
  if (!hp[target]) {
    for (const [j, key] of [392, 494, 587, 784].entries())
      note(key, 0.41, false, fx, 0.161, 0.15 + j * 0.11, 1)
  }
  $('callout').textContent = hp[target] ? (perfect ? 'БАМ! ' : '') + '−' + damage : 'НОКАУТ!'
  $('callout').style.color = actor ? '#ff8b80' : '#fff353'
}
let idleDt = 0,
  renderDebt = 0
function tick(now) {
  const dt = Math.min(50, now - last)
  last = now
  requestAnimationFrame(tick)
  if (
    platform.blocked ||
    $('panel').open ||
    phase === 'end' ||
    mode === 'map' ||
    (mode === 'store' && $('train').classList.contains('active'))
  )
    return
  time += dt
  gesture.step(dt)
  idleDt += dt
  renderDebt += dt
  const interval = 1000 / (phase === 'idle' ? 24 : phase === 'aim' && !gesture.active ? 30 : 60)
  if (renderDebt >= interval - 0.2 || time === 0) {
    if (phase === 'aim') gesture.draw()
    renderGame(
      phase,
      time,
      actor,
      phase === 'hit' && !hp[1 - actor],
      phase === 'hit' && perfect,
      idleDt,
      data.shake,
    )
    idleDt = 0
    renderDebt = Math.max(0, Math.min(interval - 0.3, renderDebt - interval))
  }
  if (phase === 'idle') return
  if (phase === 'aim') {
    return
  } else if (phase === 'wait') {
    if (time > 900 - battle.rank * 80 - battle.level * 46) {
      const blow = enemyStrike(battle, Math.random(), combo[0], guarded)
      damage = blow.damage
      enemyTier = blow.tier
      gesture.cancel()
      perfect = false
      swing(1)
    }
  } else {
    const target = 1 - actor
    if (phase === 'swing') {
      if (time >= 370) impact()
      return
    }
    const knockout = !hp[target],
      q = Math.min(1, time / 640)
    const bounce = Math.sin(Math.min(1, q * 2) * Math.PI) ** 0.6
    $('callout').style.transform = `rotate(-8deg) scale(${1 + 0.35 * bounce}) translateY(${-q * 20}px)`
    if (time > (knockout ? 940 : 660)) {
      $('callout').textContent = ''
      if (knockout && !duo && actor === 1 && !revived && platform.adsEnabled) lastChance()
      else if (knockout) finish(actor)
      else if (duo) ready(target)
      else if (actor) ready()
      else {
        phase = 'wait'
        time = 0
        $('hint').textContent = 'СОПЕРНИК ГОТОВИТСЯ'
        $('motion').className = 'reverse'
        $('motion').textContent = 'УКЛОНИСЬ  ↓'
        $('tip').textContent = 'Проведи вниз или нажми ↓, чтобы снизить урон'
      }
    }
  }
}
function pause() {
  if (mode !== 'bout' || phase === 'end') return
  modal(`<h2 id="heading">ПАУЗА</h2><p>Отведи ладонь назад и быстро проведи по щеке. Два точных удара подряд дают +10 к урону. ${duo ? 'На клавиатуре зажмите и отпустите A или L.' : 'При замахе соперника проведи вниз для уклона.'}</p>
 <button class="gold" id="resume">ПРОДОЛЖИТЬ</button>${phase === 'aim' ? '<button id="learn">Пробный удар</button>' : ''}<button id="options">Настройки</button><button id="exit">В меню</button>`)
  if ($('learn'))
    $('learn').onclick = () => {
      $('panel').close()
      gesture.train()
    }
  $('resume').onclick = () => $('panel').close()
  $('options').onclick = () => settings(pause)
  $('exit').onclick = home
}
function lastChance() {
  checkpoint(null)
  phase = 'end'
  const amount = recoveryHP(max[0])
  modal(`<h2 id="heading">НОКАУТ</h2><p>У соперника осталось ${hp[1]} ОЗ.<br>Восстанови 30% здоровья и бей первым.<br>Один раз за бой.</p>
 <button id="next">Принять поражение · +${prizeFor(false)} ★</button>`)
  const decline = () => finish(1)
  $('next').onclick = decline
  platform.offer(
    amount,
    () => {
      revived = true
      hp[0] = amount
      combo[0] = 0
      actor = 0
      perfect = false
      $('panel').close()
      health()
      renderGame('aim', 0, 0, false, false, 0, data.shake)
      ready()
    },
    decline,
  )
}
function coach() {
  if (duo || battle.rank < 1) return null
  const close = hp[1] <= hitResult(82, 0, data.power).damage
  const choices = (close ? ['life', 'power'] : ['power', 'life']).filter((k) => data[k] < 6)
  const key = choices.find((k) => upgradeCost(data[k]) <= data.coins) || choices[0]
  if (!key) return null
  const cost = upgradeCost(data[key])
  const name = key === 'life' ? 'Здоровье' : 'Сила'
  const benefit = key === 'life' ? '+15 ОЗ с начала боя' : '+5 к урону точного удара'
  const reason = close
    ? 'До победы хватило бы одного точного удара.'
    : 'У соперника осталось ' + hp[1] + ' ОЗ.'
  const price = cost > data.coins ? 'Не хватает ' + (cost - data.coins) + ' ★' : cost + ' ★'
  return { key, text: reason + '<br><strong>' + name + ' · ' + price + '</strong><br>' + benefit }
}
function finish(winner) {
  if (!duo) checkpoint(null)
  phase = 'end'
  note(duo || !winner ? 880 : 140, 0.6)
  let title,
    info,
    action,
    payout = 0
  if (duo) {
    scores[winner]++
    const over = scores[winner] === 2
    title = 'ИГРОК ' + (winner + 1) + (over ? ' ПОБЕДИЛ!' : ' ВЫИГРАЛ РАУНД')
    info = 'Счёт ' + scores.join(' : ')
    action = over ? 'РЕВАНШ' : 'СЛЕДУЮЩИЙ РАУНД'
  } else {
    const win = !winner,
      prize = prizeFor(win, league(), data.level)
    data.streak = win ? data.streak + 1 : 0
    if (win) data.wins++
    record = data.streak > data.best
    if (record) data.best = data.streak
    data.coins += prize
    payout = prize
    const champ = win && data.level === 4
    if (champ) data.cups++
    if (win) data.level = (data.level + 1) % 5
    save()
    title = champ ? 'КУБОК ТВОЙ!' : win ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ'
    info =
      'Награда +' +
      prize +
      ' ★' +
      (bonus ? '<br>Задание дня +75 ★' : '') +
      '<br>Баланс <span id="balance">' +
      data.coins +
      '</span> ★ · Кубки ' +
      data.cups +
      (champ
        ? '<br>Лига · ' + leagues[league()]
        : record && data.best > 1
          ? '<br>Рекорд · ' + data.best + ' подряд'
          : '')
    action = champ ? 'КАРТА ЛИГ' : win ? 'ДАЛЕЕ · ' + roster[data.level + 1] : 'РЕВАНШ'
  }
  const advice = winner ? coach() : null
  modal(`<h2 id="heading">${title}</h2><p>${info}</p>${advice ? '<p id="advice">' + advice.text + '</p>' : ''}<button class="gold" id="next">${action}</button>
 ${duo ? '' : '<button id="toShop">' + (advice ? 'К УЛУЧШЕНИЯМ' : 'МАГАЗИН') + '</button>'}<button id="exit">В меню</button>`)
  $('next').onclick =
    !duo && !winner && data.level === 0 ? leagueMap : () => start(duo, duo && !scores.includes(2))
  $('exit').onclick = home
  if (!duo && !winner && !revived) platform.offer(payout)
  if (!duo)
    $('toShop').onclick = () => {
      shop()
      upgrades()
      if (advice) $(advice.key).classList.add('suggested')
    }
}
$('panel').oncancel = (e) => {
  if (phase === 'end') e.preventDefault()
}
$('pause').onclick = pause
$('sound').onclick = () => settings()
$('back').onclick = home
window.interruptGesture = () => gesture.cancel()
window.androidBack = () => {
  if ($('panel').open) {
    if (phase !== 'end') $('panel').close()
    else home()
  } else if (mode === 'bout') pause()
  else home()
}
window.androidPause = () => {
  platform.hold('android', true)
  if (!$('panel').open) pause()
}
window.androidResume = () => platform.hold('android', false)
document.addEventListener('keyup', (e) => gesture.keyUp(e.code))
$('league').onclick = () => start()
$('duel').onclick = setup
$('fight').onclick = () => start(true)
$('shop').onclick = shop
$('train').onclick = upgrades
$('skins').onclick = showSkin
document.addEventListener('keydown', (e) => {
  if (platform.blocked || $('panel').open) return
  if (e.code === 'Escape') {
    e.preventDefault()
    mode === 'bout' ? pause() : home()
    return
  }
  if (mode !== 'bout' || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.code === 'ArrowDown' || e.code === 'Space' || e.code === 'KeyA' || e.code === 'KeyL') {
    e.preventDefault()
    if (!e.repeat) gesture.keyDown(e.code)
  }
})
async function boot() {
  await Promise.all([
    platform.init(),
    window.flatReady,
    document.fonts.ready,
    ...[...document.images].map((img) => img.decode().catch(() => {})),
  ])

  home()
  platform.playable()
  requestAnimationFrame(tick)
}
$('arena').addEventListener('webglcontextlost', async (e) => {
  e.preventDefault()
  platform.hold('context', true)
  const ids =
    mode === 'home'
      ? [data.skin, data.skin === 1 ? 0 : 1]
      : mode === 'store'
        ? [selected]
        : mode === 'setup' || duo
          ? pair
          : [data.skin, data.level + 1]
  await enableFlat()
  drawArena(ids)
  platform.hold('context', false)
  if (!$('panel').open) pause()
})
boot()

// Map uses the same cup and opponent counters as the tournament.
function leagueMap() {
  screen('map')
  const rank = league()
  $('route').innerHTML = leagues
    .map((name, i) => {
      const current = i === rank,
        completed = i < data.cups
      const label = current
        ? (completed ? 'Защита · ' : 'Бой ') + (data.level + 1) + ' / 5'
        : completed
          ? 'Кубок взят'
          : 'Закрыто'
      const icon = current
        ? '<path d="M14 1 4 14h7l-2 9 11-14h-7z"/>'
        : completed
          ? '<use href="#cup"/>'
          : '<path fill-rule="evenodd" d="M5 10h1V7a6 6 0 0 1 12 0v3h1v12H5zm4 0h6V7a3 3 0 0 0-6 0z"/>'
      return `<div class="stop ${current ? 'current' : completed ? 'passed' : ''}"><svg viewBox="0 0 24 24">${icon}</svg><div>${name}<small>${label}</small></div></div>`
    })
    .join('')
  const b = rules(false)
  const current = readRound()?.hp || b.health
  $('opponent').textContent = roster[data.level + 1] + ' · ' + current[1] + ' ОЗ'
  const turns = Math.ceil(current[1] / hitResult(56, 0, data.power).damage)
  const safe = (turns - 1) * (b.attack + 6) < current[0]
  $('opponent').textContent += safe
    ? ' · ' + turns + ' сильных уд.'
    : data.power === 6 && data.life === 6
      ? ' · Собери серию'
      : ' · Улучши ' + (data.life < data.power ? 'здоровье' : 'силу')
  $('continueLeague').textContent = 'В БОЙ'
}
$('openMap').onclick = leagueMap
$('continueLeague').onclick = () => start()
