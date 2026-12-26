// Input in arena units, mirrored for player two. Sweep between samples, including coalesced flicks.
const gesture = (() => {
  const zone = document.getElementById('bout'),
    canvas = document.getElementById('guide'),
    ctx = canvas.getContext('2d')
  let drag = null,
    key = null,
    active = false,
    coast = 0,
    w,
    h,
    u,
    mid,
    defense = false,
    hint = true
  const palm = { x: -1.9, y: 0.17 },
    target = { x: 1.61, y: -0.48 }
  let x,
    y,
    vx,
    vy,
    gx,
    gy,
    pull,
    release,
    impactPoint = null,
    duck = 0,
    practice = false,
    keyboardScore = null
  const clamp = (n, l, r) => Math.max(l, Math.min(r, n)),
    dir = () => (turn ? -1 : 1)
  function resize() {
    const box = document.body.getBoundingClientRect()
    w = box.width
    h = box.height
    const dpr = Math.min(devicePixelRatio, 1.75)
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    u = Math.min(w / 6.56, h / 6.28)
    mid = h / 2 - Math.max(0, 1 - w / h) * 1.45 * u
    if (active || drag) cancel()
  }
  function cancel() {
    if (active && phase === 'aim') {
      $('hint').textContent = practice ? 'ПРОБНЫЙ УДАР' : duo ? 'ИГРОК ' + (turn + 1) : 'ТВОЙ ХОД'
      $('motion').textContent = turn ? '← ПРОВЕДИ ВЛЕВО' : 'ПРОВЕДИ ВПРАВО →'
      $('tip').textContent = 'Отведи ладонь назад и резко проведи к цели'
    }
    drag = key = null
    coast = 0
    active = false
    pull = vx = vy = 0
    keyboardScore = null
    x = gx = palm.x
    y = gy = palm.y
    defense = false
    hint = true
    ctx.clearRect(0, 0, w, h)
  }
  function reset() {
    cancel()
    duck = 0
    impactPoint = null
    hint = true
  }
  function allowed() {
    return mode === 'bout' && !platform.blocked && !$('panel').open
  }
  function down(e) {
    if (
      !allowed() ||
      active ||
      drag ||
      key ||
      e.button !== 0 ||
      !e.isPrimary ||
      e.target.closest('button')
    )
      return
    const guard = !duo && phase === 'wait'
    if (phase !== 'aim' && !guard) return
    e.preventDefault()
    unlock()
    cancel()
    defense = guard
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    zone.setPointerCapture(e.pointerId)

    if (!guard) {
      active = true
      hint = false
    }
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId || !allowed()) return
    const dx = (e.clientX - drag.x) / u,
      dy = (e.clientY - drag.y) / u
    if (defense) {
      if (phase === 'wait' && dy > 0.55 && dy > Math.abs(dx) * 0.8 && !guarded) {
        guarded = true
        duck = 1
        note(380, 0.14)
        $('hint').textContent = 'УКЛОН · −30%'
        $('tip').textContent = 'Ответ будет слабее'
        cancel()
      }
      return
    }
    const travel = dx * dir()
    // Keep room for the forward stroke on narrow screens.
    const back = Math.min(maxPull, Math.max(0, -travel) * (w < h ? 1.55 : 1))
    pull = Math.max(pull, back)
    gx = palm.x + (travel < 0 ? -back : Math.min(4.44, travel * (1 + 0.18 * pull)))
    // Follow the shoulder's natural upward arc for horizontal flicks.
    const lift = 0.4 * clamp((gx - palm.x) / 3.45, 0, 1) * clamp(1 - Math.abs(dy) / 0.65, 0, 1)
    gy = clamp(palm.y + dy - lift - 0.26 * back, -1.84, 1.08)
  }
  function up(e) {
    if (!drag || drag.id !== e.pointerId) return
    move(e)
    drag = null
    if (defense || !allowed()) {
      cancel()
      return
    }
    if (!active) return
    coast = 215
    release = gx
  }
  function finish(score) {
    const landing = { x: clamp(x, -3, 2.1), y: clamp(y, -1.7, 1.3) }
    cancel()
    impactPoint = landing
    if (practice) {
      practice = false
      reset()
      feedbackLesson(score)
    } else strike(score)
  }
  function feedbackLesson(score) {
    if (score > 0 && !data.learnedSwing) {
      data.learnedSwing = true
      save()
    }
    $('motion').textContent = turn ? '← ПРОВЕДИ ВЛЕВО' : 'ПРОВЕДИ ВПРАВО →'
    $('hint').textContent = score >= 82 ? 'ОТЛИЧНО!' : score ? 'ЕСТЬ КОНТАКТ!' : 'ЧУТЬ МИМО'
    $('tip').textContent = 'Тренировка окончена · Теперь твой ход'
    note(score ? 780 : 160, 0.21)
  }
  function step(ms) {
    duck = Math.max(0, duck - ms / 840)
    if (phase !== 'aim') return
    if (key) {
      key.ms += ms
      pull = maxPull * clamp(key.ms / 780, 0, 1)
      gx = palm.x - pull
      gy = palm.y - pull * 0.26
    }
    if (active) {
      const count = Math.ceil(ms / 5),
        dt = ms / 1000 / count
      for (let j = 0; j < count && active; j++) {
        const prevX = x,
          prevY = y
        const free = coast > 0 && coast < 132
        if (!free) {
          vx += (gx - x) * 520 * dt
          vy += (gy - y) * 520 * dt
        }
        const friction = Math.exp(-(free ? 13 : 33) * dt)
        vx *= friction
        vy *= friction
        x += vx * dt
        y += vy * dt
        if (coast) coast = Math.max(0.001, coast - dt * 1000)
        if (vx > 0 && x > target.x - 0.67) {
          const t = clamp((target.x - prevX) / (x - prevX || 1), 0, 1)
          const distance = Math.hypot(
            prevX + (x - prevX) * t - target.x,
            prevY + (y - prevY) * t - target.y,
          )
          if (distance <= 0.65) {
            const error = Math.abs(y - target.y)
            const score = keyboardScore ?? swipeScore(vx, pull, error)
            x = target.x - 0.38
            finish(score)
            return
          }
        }
      }
      if (coast && coast < 1) {
        if (release > palm.x + 1.35) finish(0)
        else {
          cancel()
          hint = true
          $('tip').textContent = 'Проведи дальше, до лица соперника'
        }
      }
    }
  }
  function draw() {
    ctx.clearRect(0, 0, w, h)
    if (phase !== 'aim') return
    const zoom = window.flatMode ? 1 : aimZoom()
    const px = (n) => w / 2 + n * u * dir() * zoom,
      py = (n) => h / 2 + (mid - h / 2 + n * u) * zoom
    const pulse = (time % 1450) / 1450
    const tx = px(target.x),
      ty = py(target.y)
    ctx.save()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#ffcd4c'
    ctx.shadowColor = '#210f08'
    ctx.shadowBlur = 3
    if (hint || active || practice) {
      const r = u * (active ? 0.285 : 0.25 + 0.034 * Math.sin(time * 0.006))
      ctx.beginPath()
      ctx.arc(tx, ty, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#ffda65'
      ctx.beginPath()
      ctx.arc(tx, ty, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    if (!active && (practice || !data.learnedSwing)) {
      showSwing(px, py)
    } else if (!active && hint) {
      const a = px(-1.58),
        b = px(1.22),
        cy = py(0.13),
        dy = py(-0.41)
      ctx.lineCap = 'round'
      ctx.setLineDash([4, 8])
      ctx.strokeStyle = '#fff4cecd'
      ctx.beginPath()
      ctx.moveTo(a, cy)
      ctx.lineTo(b, dy)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeStyle = '#ffcf43'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(b - dir() * 12, dy - 5)
      ctx.lineTo(b, dy)
      ctx.lineTo(b - dir() * 10, dy + 9)
      ctx.stroke()
      if (data.shake) {
        ctx.beginPath()
        ctx.arc(a + (b - a) * pulse, cy + (dy - cy) * pulse, 4, 0, 2 * Math.PI)
        ctx.fill()
      }
    } else if (active) {
      ctx.strokeStyle = '#ffe9adbc'
      ctx.lineWidth = 3
      ctx.beginPath()
      const visibleX = handX(zoom)
      ctx.moveTo(px(visibleX), py(y))
      ctx.lineTo(px(visibleX - vx * 0.042), py(y - vy * 0.042))
      ctx.stroke()
      if (window.flatMode) {
        ctx.beginPath()
        ctx.arc(px(visibleX), py(y), 0.27 * u, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (pull > 0.05) {
        const label =
          pull >= maxPull ? 'ПОЛНЫЙ ЗАМАХ' : 'ЗАМАХ · ' + Math.round((pull / maxPull) * 100) + '%'
        if ($('hint').textContent !== label) $('hint').textContent = label
        const action = key ? 'ОТПУСТИ КЛАВИШУ' : turn ? '← БЕЙ ВЛЕВО' : 'БЕЙ ВПРАВО →'
        const tip =
          pull >= maxPull
            ? key
              ? 'Полная сила удара'
              : 'Резко проведи к цели'
            : 'Чем дальше замах, тем сильнее удар'
        if ($('motion').textContent !== action) $('motion').textContent = action
        if ($('tip').textContent !== tip) $('tip').textContent = tip
      }
    }
    ctx.restore()
  }
  function showSwing(px, py) {
    const t = time % 3000
    const start = px(-1.04),
      back = px(-2.6),
      end = px(target.x)
    const y0 = py(0.46),
      yb = py(0.62),
      endY = py(target.y)
    const out = clamp((t - 350) / 850, 0, 1),
      into = clamp((t - 1520) / 370, 0, 1) ** 2
    const cx = start + (back - start) * out + (end - back) * into,
      cy = y0 + (yb - y0) * out + (endY - yb) * into
    ctx.lineCap = 'round'
    function arrow(a, b, c, d, color) {
      ctx.save()
      ctx.translate(a, b)
      ctx.rotate(Math.atan2(d - b, c - a))
      const length = Math.hypot(d - b, c - a)
      ctx.strokeStyle = color
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(length, 0)
      ctx.moveTo(length - 10, -7)
      ctx.lineTo(length, 0)
      ctx.lineTo(length - 10, 7)
      ctx.stroke()
      ctx.restore()
    }
    arrow(start, y0, back, yb, '#fffae7')
    arrow(back, yb - 14, end - dir() * u * 0.32, endY, '#ffcd4c')
    ctx.fillStyle = '#fffae7'
    ctx.strokeStyle = '#33271a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(data.shake ? cx : start, data.shake ? cy : y0, 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fill()
    if (!practice) {
      const label = turn ? 'Сначала вправо, затем резко влево' : 'Сначала влево, затем резко вправо'
      if ($('tip').textContent !== label) {
        $('hint').textContent = 'КАК БИТЬ'
        $('motion').textContent = 'ЗАЖМИ И ВЕДИ'
        $('tip').textContent = label
      }
    }
  }
  function handX(zoom) {
    if (x >= palm.x) return x
    const room = w / (2 * u * zoom) + palm.x - 0.86
    return palm.x - (palm.x - x) * Math.min(1, room / maxPull)
  }
  function aimZoom() {
    return active
      ? 1 - 0.155 * clamp((palm.x - x) / maxPull, 0, 1) * clamp((4.9 - w / (2 * u)) / 1.62, 0, 1)
      : 1
  }
  function pose() {
    if (phase === 'aim' && active)
      return {
        zoom: aimZoom(),
        x: handX(aimZoom()) * dir(),
        y,
        reach: clamp((x - palm.x) / 3.45, 0, 1),
        wind: clamp((palm.x - x) / maxPull, 0, 1),
      }
    if (phase === 'hit' && impactPoint && (duo || actor === 0) && time < 310) {
      const t = clamp((time - 74) / 236, 0, 1) ** 1.5
      return {
        x: (impactPoint.x + (palm.x - impactPoint.x) * t) * dir(),
        y: impactPoint.y + (palm.y - impactPoint.y) * t,
        reach: clamp((impactPoint.x - palm.x) / 3.45, 0, 1) * (1 - t),
        wind: 0,
      }
    }
  }
  function keyDown(code) {
    if (!allowed()) return
    if (code === 'ArrowDown' && !duo && phase === 'wait') {
      guarded = true
      duck = 1
      $('hint').textContent = 'УКЛОН · −30%'
      return
    }
    if (phase !== 'aim' || active || code !== (duo ? (turn ? 'KeyL' : 'KeyA') : 'Space')) return
    unlock()
    cancel()
    active = true
    key = { code, ms: 0 }
  }
  function keyUp(code) {
    if (!allowed() || key?.code !== code) return
    const power = clamp(key.ms / 780, 0, 1)
    keyboardScore = Math.round(24 + 76 * power)
    key = null
    gx = target.x + 0.28
    gy = target.y + (1 - power) * 0.33
    coast = 215
    release = gx
  }
  function train() {
    reset()
    practice = true
    $('hint').textContent = 'ПРОБНЫЙ УДАР'
    $('tip').textContent = 'Оттяни ладонь назад и резко проведи к цели'
  }
  zone.addEventListener('pointerdown', down)
  zone.addEventListener('pointermove', move)
  zone.addEventListener('pointerup', up)
  zone.addEventListener('pointercancel', cancel)
  new ResizeObserver(resize).observe(document.body)
  resize()
  reset()
  return {
    reset,
    cancel,
    step,
    pose,
    keyDown,
    keyUp,
    train,
    draw,
    get active() {
      return active
    },
    get duck() {
      return duck
    },
    leave() {
      practice = false
      reset()
    },
  }
})()
