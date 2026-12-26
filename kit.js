import * as T from 'three'

// Screen-printed tournament jerseys. The UVs follow the chest as it tapers to the waist.
const prints = new Map()
export function jerseyPrint(model, id, mirrored, base, accent) {
  const key = [id, mirrored, base, accent].join()
  if (!prints.has(key)) {
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 288
    const c = canvas.getContext('2d')
    c.scale(0.75, 0.75)
    const rgb = (color) => '#' + color.toString(16).padStart(6, '0')
    const trim = rgb(accent),
      cream = '#fff1d2',
      ink = '#101625'
    function stripe(fill, width, points) {
      c.strokeStyle = fill
      c.lineWidth = width
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.stroke()
    }
    c.fillStyle = rgb(base)
    c.fillRect(0, 0, 512, 384)
    if (mirrored) {
      c.translate(512, 0)
      c.scale(-1, 1)
    }
    const v = (y) => [
      [0, y - 109],
      [256, y],
      [512, y - 109],
    ]
    const diagonal = (y) => [
      [0, y],
      [512, y - 268],
    ]
    switch (id) {
      case 0:
        stripe(ink, 68, v(210))
        stripe(trim, 19, v(184))
        stripe(cream, 6, v(206))
        break
      case 1:
        for (let j = 0; j < 4; j++) stripe(ink + '54', 42, diagonal(186 + j * 124))
        stripe(trim, 50, diagonal(362))
        stripe(cream, 8, diagonal(400))
        break
      case 2:
        for (let x = 0; x <= 512; x += 48)
          stripe(ink + '66', 14, [
            [x, 0],
            [x, 384],
          ])
        stripe(trim, 41, [
          [0, 164],
          [512, 164],
        ])
        stripe(cream, 5, [
          [0, 195],
          [512, 195],
        ])
        break
      case 3:
        for (let y = 0; y < 384; y += 36)
          stripe(cream + '55', 3, [
            [0, y],
            [512, y],
          ])
        stripe(ink, 94, v(201))
        stripe(trim, 12, v(235))
        break
      case 4:
        stripe(ink, 105, [
          [0, 64],
          [512, 327],
        ])
        stripe(trim, 14, [
          [0, 130],
          [512, 393],
        ])
        break
      case 5:
        for (let y = 62; y < 512; y += 49) stripe(trim + '57', 3, v(y))
        stripe(trim, 21, v(186))
        stripe(trim, 7, v(208))
        break
    }
    // League crest above the squad number.
    c.save()
    c.translate(256, 141)
    c.beginPath()
    c.moveTo(-32, -22)
    c.lineTo(32, -22)
    c.lineTo(28, 16)
    c.lineTo(0, 36)
    c.lineTo(-28, 16)
    c.closePath()
    c.fillStyle = ink
    c.fill()
    c.strokeStyle = cream
    c.lineWidth = 4
    c.stroke()
    c.fillStyle = trim
    c.fill(new Path2D('M0 -15 L16 -15 L6 0 L17 0 L-8 26 L-3 7 L-16 7 Z'))
    c.restore()
    c.font = '900 110px Arial'
    c.textAlign = 'center'
    c.lineWidth = 11
    c.strokeStyle = ink
    c.fillStyle = cream
    const number = ['07', '11', '23', '58', '04', '01'][id]
    c.strokeText(number, 256, 316)
    c.fillText(number, 256, 316)
    c.fillStyle = '#10162222'
    for (let y = 0; y < 384; y += 5) for (let x = (y % 2) * 2; x < 512; x += 5) c.fillRect(x, y, 2, 2)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 2
    prints.set(key, new T.MeshStandardMaterial({ map, roughness: 0.89, vertexColors: true }))
  }
  const geo = model.geometry.clone(),
    pos = geo.attributes.position,
    uv = []
  for (let i = 0; i < pos.count; i++) uv.push(0.5 + 0.45 * pos.getX(i), (pos.getY(i) + 0.08) / 1.94)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  model.geometry = geo
  model.userData.dynamic = true
  model.material = prints.get(key)
}
