// The packaging step includes VK Bridge only in the VK artifact.
const platform = (() => {
  const target = document.documentElement.dataset.host || 'offline'
  const holds = new Set()
  let sdk,
    bridge,
    playing = false,
    video = false,
    ready = false,
    blocked = false
  const safe = (fn) => {
    try {
      Promise.resolve(fn()).catch(() => {})
    } catch {}
  }
  function sync() {
    const active = ready && !holds.size && !video
    const battle = active && mode === 'bout' && phase !== 'end' && !$('panel').open
    if (playing !== battle) {
      playing = battle
      safe(() => sdk?.features?.GameplayAPI?.[battle ? 'start' : 'stop']())
    }
    blocked = !active
    if (audio) {
      if (blocked) safe(() => audio.suspend())
      else if (audio.state === 'suspended') safe(() => audio.resume())
    }
  }
  function hold(key, on) {
    if (on) window.interruptGesture?.()
    if (on) holds.add(key)
    else holds.delete(key)
    sync()
  }
  const limit = (promise, ms = 5500) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), ms)
      Promise.resolve(promise)
        .then(resolve, reject)
        .finally(() => clearTimeout(timer))
    })
  async function init() {
    document.addEventListener('visibilitychange', () => hold('hidden', document.hidden))
    if (document.hidden) holds.add('hidden')
    addEventListener('blur', () => hold('blur', true))
    addEventListener('focus', () => hold('blur', false))
    addEventListener('pagehide', () => hold('page', true))
    addEventListener('pageshow', () => hold('page', false))
    document.addEventListener('contextmenu', (e) => e.preventDefault())
    $('panel').addEventListener('close', sync)
    try {
      if (target === 'yandex') {
        sdk = await limit(window.YaGames.init())
        const language = sdk.environment.i18n.lang
        document.documentElement.lang = ['ru'].includes(language) ? language : 'ru'
        sdk.on('game_api_pause', () => hold('host', true))
        sdk.on('game_api_resume', () => hold('host', false))
      } else if (target === 'vk') {
        bridge = window.slapBridge
        bridge.subscribe(({ detail }) => {
          if (detail.type === 'VKWebAppViewHide') hold('host', true)
          if (detail.type === 'VKWebAppViewRestore') hold('host', false)
        })
        await limit(bridge.send('VKWebAppInit'))
      }
    } catch {
      bridge = null
    }
  }
  function playable() {
    ready = true
    document.body.inert = false
    $('loading').hidden = true
    safe(() => sdk?.features?.LoadingAPI?.ready())
    sync()
  }
  function reward(grant) {
    if (sdk)
      return new Promise((resolve, reject) => {
        const request = sdk.adv.showRewardedVideo({
          callbacks: {
            onRewarded: grant,
            onClose: resolve,
            onError: reject,
          },
        })
        request?.catch?.(reject)
      })
    return bridge.send('VKWebAppShowNativeAds', { ad_format: 'reward' }).then((r) => {
      if (r.result === true) grant()
    })
  }
  function adsEnabled() {
    return !!(sdk?.adv?.showRewardedVideo || bridge)
  }
  async function offer(amount, resume, unavailable) {
    if (!adsEnabled()) return
    const next = $('next')
    if (bridge) {
      try {
        if (!(await limit(bridge.send('VKWebAppCheckNativeAds', { ad_format: 'reward' }))).result)
          return next?.isConnected && unavailable?.()
      } catch {
        return next?.isConnected && unavailable?.()
      }
    }
    if (!next?.isConnected) return
    const button = document.createElement('button')
    button.id = 'reward'
    if (resume) {
      button.textContent = 'Смотреть рекламу · +' + amount + ' ОЗ'
      button.className = 'gold'
      next.before(button)
    } else {
      button.textContent = 'Смотреть рекламу · +' + amount + ' монет'
      next.after(button)
    }
    button.onclick = async () => {
      if (video || button.disabled || blocked) return
      video = true
      sync()
      button.disabled = true
      $('content').inert = true
      button.textContent = 'Загрузка рекламы…'
      let granted = false,
        closed = false
      function grant() {
        if (granted || closed) return
        granted = true
        if (resume) return
        data.coins += amount
        save()
        $('balance').textContent = data.coins
      }
      try {
        await limit(reward(grant), 125000)
        button.textContent = 'Просмотр прерван'
      } catch {
        button.textContent = 'Реклама недоступна'
      } finally {
        closed = true
        if (granted && !resume) button.textContent = 'Начислено ' + amount + ' монет'
        video = false
        $('content').inert = false
        sync()
        if (granted && resume && next.isConnected) resume()
      }
    }
  }
  return {
    storage: {
      read: (key) => localStorage.getItem(key),
      write: (key, value) => localStorage.setItem(key, value),
    },
    identity: { kind: 'guest' },
    purchases: {
      realMoney: false,
      spendCoins(profile, price) {
        if (
          !Number.isSafeInteger(price) ||
          price < 0 ||
          !Number.isSafeInteger(profile.coins) ||
          profile.coins < price
        )
          return false
        profile.coins -= price
        return true
      },
    },
    target,
    init,
    playable,
    offer,
    get adsEnabled() {
      return adsEnabled()
    },
    hold,
    sync,
    get blocked() {
      return blocked
    },
    get video() {
      return video
    },
  }
})()
