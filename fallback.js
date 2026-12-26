// A failed WebGL context cannot be reused as a 2D context.
function enableFlat() {
  window.flatMode = true
  window.setQuality = () => {}
  const old = document.getElementById('arena')
  const node = old.cloneNode(false)
  old.replaceWith(node)
  const ctx = node.getContext('2d')
  const frames = Array.from({ length: 6 }, (_, n) =>
    Array.from({ length: 5 }, (_, k) => {
      const img = new Image()
      img.src = window.offlineFrames?.[n * 5 + k] || 'assets/frames/' + n + '-' + k + '.webp'
      return img
    }),
  )
  let ids = [0, 1],
    w,
    h
  function resize() {
    w = node.clientWidth
    h = node.clientHeight
    const dpr = Math.min(1.75, devicePixelRatio)
    node.width = w * dpr
    node.height = h * dpr
    ctx.scale(dpr, dpr)
  }
  new ResizeObserver(resize).observe(node)
  window.drawArena = (list) => {
    ids = list
    resize()
    renderGame('idle', 0, 0, false)
  }
  window.renderGame = (phase, time, actor, ko) => {
    const home = document.body.dataset.screen === 'home',
      vertical = w <= h
    const x = home && !vertical ? w * 0.67 : w * 0.5
    const scale = home
      ? vertical
        ? Math.min(w / 4.64, h / 7.35)
        : Math.min(w / 8.35, h / 3.75)
      : ids.length === 1
        ? Math.min(h / 7, w / 3.9)
        : Math.min(h / 6.32, w / 6.11)
    const y = home
      ? vertical
        ? h * 0.245 + scale * 1.95
        : h * 0.5 + scale * 1.53
      : h * 0.5 + scale * (vertical ? 0.5 : 1.04)
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    if (ids.length === 2) {
      ctx.fillStyle = '#242324'
      ctx.fillRect(-0.71, -0.54, 1.42, 3.8)
      ctx.fillStyle = '#a76420'
      ctx.fillRect(-1, -0.58, 2, 0.19)
      ctx.fillStyle = '#352f2a'
      ctx.fillRect(-1, -0.73, 2, 0.25)
    }
    for (const i of [1 - actor, actor]) {
      if (ids[i] === undefined) continue
      const impact = phase === 'hit',
        wind = phase === 'swing'
      const launch = impact && ko && i !== actor ? Math.min(1, time / 800) : 0
      const pose = typeof gesture !== 'undefined' ? gesture.pose() : null
      const idx =
        i === actor && pose
          ? pose.wind > 0.29
            ? 1
            : pose.reach > 0.82
              ? 3
              : pose.reach > 0.28
                ? 2
                : 0
          : i !== actor
            ? impact && time < 420
              ? 4
              : 0
            : wind
              ? time < 240
                ? 1
                : 2
              : impact && time < 245
                ? time < 126
                  ? 3
                  : 2
                : 0
      const img = frames[ids[i]][idx]
      ctx.save()
      ctx.scale(i ? -1 : 1, 1)
      ctx.translate(
        ids.length === 1 ? 0 : -(home ? 1.57 : 1.81) - launch * 5,
        launch * (7 * launch - 4),
      )
      ctx.rotate(-launch * 2.7)
      if (img.naturalWidth) ctx.drawImage(img, -3.65, -3.65, 7.3, 7.3)
      ctx.restore()
    }
    ctx.restore()
  }
  return Promise.all(frames.flat().map((img) => img.decode().catch(() => {})))
}
window.flatReady = window.drawArena ? Promise.resolve() : enableFlat()
