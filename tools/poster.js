// Dedicated marketing scene. Built with the game's mesh factories, without a game session.
window.renderPoster = (square) => {
  const w = square ? 512 : 800,
    h = square ? 512 : 470
  const out = document.createElement('canvas')
  out.width = w * 2
  out.height = h * 2
  const ctx = out.getContext('2d')
  ctx.scale(2, 2)
  const mid = w * 0.5,
    cy = h * 0.46
  const glow = ctx.createRadialGradient(mid, cy, 20, mid, cy, w * 0.7)
  glow.addColorStop(0, '#fff6b8')
  glow.addColorStop(0.42, '#ffb227')
  glow.addColorStop(1, '#c73d17')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  for (let j = 0; j < 35; j++) {
    const a = (j * 2 * pi) / 35
    ctx.beginPath()
    ctx.moveTo(mid, cy)
    ctx.lineTo(mid + Math.cos(a) * 900, cy + Math.sin(a) * 900)
    ctx.lineTo(mid + Math.cos(a + 0.063) * 900, cy + Math.sin(a + 0.063) * 900)
    ctx.fillStyle = '#ffed912e'
    ctx.fill()
  }
  for (let y = 0; y < h; y += 10)
    for (let x = 0; x < w; x += 10) {
      const r = Math.max(0, Math.hypot((x - mid) / w, (y - cy) / h) - 0.28) * 6
      ctx.beginPath()
      ctx.arc(x + (y % 20 ? 5 : 0), y, r, 0, 2 * pi)
      ctx.fillStyle = '#69270540'
      ctx.fill()
    }
  if (!square) {
    ctx.fillStyle = '#fff7cd'
    ctx.beginPath()
    for (const [x, y] of [
      [420, -5],
      [358, 247],
      [414, 228],
      [377, 480],
      [458, 180],
      [401, 201],
      [456, -5],
    ])
      ctx.lineTo(x, y)
    ctx.fill()
  }
  window.drawArena([0, 1])
  table.visible = false
  base.visible = false
  const left = scene.children.at(-2),
    right = scene.children.at(-1)
  players[0](1, 0, 0.24, 0, 0)
  players[1](3, 0, 0.27, 0, 0)
  left.position.x = square ? -0.12 : -1.43
  right.position.x = 1.43
  left.rotation.z = square ? -0.068 : -0.032
  right.rotation.z = 0.034
  left.children[0].rotation.y = square ? 0.26 : 0.621
  right.children[0].rotation.y = 0.695
  right.visible = !square
  camera.position.set(0, 2.185, 15)
  camera.lookAt(0, 2.225, 0)
  const half = square ? 1.31 : 1.55
  camera.left = (-half * w) / h
  camera.right = (half * w) / h
  camera.top = half
  camera.bottom = -half
  camera.zoom = 1
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(2)
  renderer.setSize(w, h, false)
  renderer.render(scene, camera)
  ctx.shadowColor = '#49211688'
  ctx.shadowOffsetY = 12
  ctx.drawImage(canvas, 0, 0, w, h)
  const result = document.createElement('canvas')
  result.width = w
  result.height = h
  result.getContext('2d').drawImage(out, 0, 0, w, h)
  return result.toDataURL()
}
