import * as T from 'three'

// Sweep keyed elliptical sections along a spline, parallel-transporting the frame.
export function ribbonGeometry(keys, reference, sides = 10) {
  const path = new T.CatmullRomCurve3(
    keys.map((k) => new T.Vector3(...k)),
    false,
    'catmullrom',
    0.42,
  )
  let u = new T.Vector3(...reference)
  const pos = [],
    rgb = [],
    idx = [],
    count = (keys.length - 1) * 4
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      point = path.getPoint(t),
      axis = path.getTangent(t)
    const v = new T.Vector3().crossVectors(axis, u).normalize()
    u.crossVectors(v, axis).normalize()
    const j = Math.min(keys.length - 2, Math.floor(i / 4)),
      f = i / 4 - j
    const radius = (k) => (keys[j][k] ?? keys[j][3]) * (1 - f) + (keys[j + 1][k] ?? keys[j + 1][3]) * f
    for (let s = 0; s < sides; s++) {
      const angle = (Math.PI * 2 * s) / sides
      const p = point
        .clone()
        .addScaledVector(u, radius(3) * Math.cos(angle))
        .addScaledVector(v, radius(4) * Math.sin(angle))
      pos.push(...p.toArray())
      const ao = 0.72 + 0.28 * Math.sin(Math.PI * t) ** 0.5
      rgb.push(ao, ao, ao)
      if (i) {
        const a = (i - 1) * sides + s,
          b = (i - 1) * sides + ((s + 1) % sides)
        idx.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function grain(kind) {
  const n = 128,
    bytes = new Uint8Array(n * n * 4)
  let seed = 583
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const r = seed / 4294967296
      const warp =
        y + 0.9 * Math.sin((x * Math.PI) / 32) + 0.5 * Math.sin((x * Math.PI) / 16 + (y * Math.PI) / 64)
      const value =
        kind === 'oak'
          ? 217 + 14 * Math.sin((warp * Math.PI) / 4) + 12 * Math.cos((warp * Math.PI) / 2) + 11 * r
          : kind === 'knit'
            ? ((x + 2 * Math.floor(y / 3)) % 5 === 0 ? 174 : 238) + 16 * r
            : kind === 'hide'
              ? 211 + 44 * r
              : 230 + 18 * Math.sin(y * 12) + 6 * r
      bytes.set([value, value, value, 255], 4 * (x + y * n))
    }
  const map = new T.DataTexture(bytes, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Join only rigid parts sharing a pivot and finish. Keep blink and arm rigs independent.
export function workshop() {
  const finishes = {}
  for (const [name, roughness, metalness] of [
    ['steel', 0.37, 0.68],
    ['hide', 0.63, 0],
    ['knit', 0.9, 0],
    ['oak', 0.58, 0],
    ['matte', 0.77, 0],
    ['eye', 0.29, 0],
  ]) {
    const map = ['matte', 'eye'].includes(name) ? null : grain(name)
    finishes[name] = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
      map,
      roughnessMap: map,
    })
  }
  return function batch(root, choose) {
    const bins = new Map()
    root.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || m.userData.dynamic || m.material.transparent) return
      let pivot = m.parent
      while (pivot !== root && !pivot.userData.rig) pivot = pivot.parent
      if (!bins.has(pivot)) bins.set(pivot, new Map())
      const sets = bins.get(pivot),
        type = m.userData.finish || choose(m.material.color.getHex())
      if (!sets.has(type)) sets.set(type, [])
      sets.get(type).push(m)
    })
    for (const [pivot, sets] of bins)
      for (const [type, parts] of sets) {
        const xyz = [],
          normals = [],
          colors = [],
          uv = [],
          indices = [],
          vec = new T.Vector3()
        for (const m of parts) {
          const matrix = new T.Matrix4()
          for (let node = m; node !== pivot; node = node.parent) {
            node.updateMatrix()
            matrix.premultiply(node.matrix)
          }
          const normal = new T.Matrix3().getNormalMatrix(matrix),
            flip = matrix.determinant() < 0
          const { position, normal: ns, color } = m.geometry.attributes,
            base = xyz.length / 3,
            tint = m.material.color
          for (let i = 0; i < position.count; i++) {
            vec.fromBufferAttribute(position, i).applyMatrix4(matrix)
            xyz.push(vec.x, vec.y, vec.z)
            const scale = type === 'knit' ? 0.91 : 0.58
            uv.push((vec.x + 0.63 * vec.z) * scale, (vec.y + 0.37 * vec.z) * scale)
            vec.fromBufferAttribute(ns, i).applyNormalMatrix(normal)
            normals.push(vec.x, vec.y, vec.z)
            colors.push(
              tint.r * (color?.getX(i) ?? 1),
              tint.g * (color?.getY(i) ?? 1),
              tint.b * (color?.getZ(i) ?? 1),
            )
          }
          const ix = m.geometry.index?.array
          for (let i = 0; i < (ix?.length ?? position.count); i += 3) {
            const a = ix?.[i] ?? i,
              b = ix?.[i + 1] ?? i + 1,
              c = ix?.[i + 2] ?? i + 2
            indices.push(base + a, base + (flip ? c : b), base + (flip ? b : c))
          }
          m.removeFromParent()
        }
        const geo = new T.BufferGeometry()
        for (const [key, values, size] of [
          ['position', xyz, 3],
          ['normal', normals, 3],
          ['color', colors, 3],
          ['uv', uv, 2],
        ])
          geo.setAttribute(key, new T.Float32BufferAttribute(values, size))
        geo.setIndex(indices)
        const model = new T.Mesh(geo, finishes[type])
        model.castShadow = model.receiveShadow = model.userData.dynamic = true
        pivot.add(model)
      }
  }
}
