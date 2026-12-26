import { jerseyPrint } from './kit.js'
import { makeRig } from './arm.js'
import { workshop, ribbonGeometry } from './atelier.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const canvas = document.querySelector('#arena')
function init() {
  const batch = workshop()
  const finish = (m, type) => {
    m.userData.finish = type
    return m
  }
  const rig = (m) => {
    m.userData.rig = true
    return m
  }
  const sweep = (parent, color, keys, reference = [1, 0, 0], sides = 10) =>
    mesh(parent, ribbonGeometry(keys, reference, compact ? 8 : sides), color, 0, 0, 0)
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const compact = Math.min(innerWidth, innerHeight) < 540 || navigator.hardwareConcurrency <= 4
  let quality =
    (typeof data !== 'undefined' && data.quality) || (compact ? 1 : devicePixelRatio > 1 ? 2 : 3)
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 3, -3, 0.1, 80)
  camera.position.set(0, 3.8, 16)
  camera.lookAt(0, 1.6, 0)
  const V = (...a) => new T.Vector3(...a),
    pi = Math.PI
  const materials = new Map(),
    shapes = new Map()
  function mesh(parent, geo, color, x, y, z) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.64 }))
    const m = new T.Mesh(geo, materials.get(color))
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  const ball = new T.SphereGeometry(1, compact ? 12 : 16, compact ? 9 : 11),
    cyl = new T.CylinderGeometry(1, 1, 1, 48)
  function sculpt(p, c, x, y, z, w, h, d, angle = 0) {
    const m = mesh(p, ball, c, x, y, z)
    m.scale.set(w, h, d)
    m.rotation.z = angle
    return m
  }
  function box(p, c, x, y, z, w, h, d, r = 0.05) {
    const key = [w, h, d, r].join()
    if (!shapes.has(key)) shapes.set(key, new RoundedBoxGeometry(w, h, d, r < 0.06 ? 1 : 2, r))
    return mesh(p, shapes.get(key), c, x, y, z)
  }
  function disk(p, c, x, y, z, w, h, d = w) {
    const m = mesh(p, cyl, c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  function light(color, intensity, x, y, z) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  scene.add(new T.HemisphereLight(0xfff2ee, 0xab8291, 1.27))
  const key = light(0xffe8d1, 1.95, 2.5, 6, 4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4.7, bottom: -3.8, near: 0.1, far: 16 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.setScalar(quality === 3 ? 1024 : 512)
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.023
  key.shadow.radius = 2
  light(0xbdeaff, 1.1, -3, 3, 4)
  light(0x88cff2, 4.65, -4, 2, -7)
  light(0xffac68, 4.45, 4, 2, -7)
  light(0xffe1ad, 2.16, 0, 4, -3)
  const flash = new T.PointLight(0xffb76b, 0, 4)
  scene.add(flash)

  const white = 0xfff9e6,
    ink = 0x1a1120,
    gold = 0xffae0a
  const styles = [
    [0xf8a568, 0x21182a, 0x075979, 0x4adaca],
    [0xf89a64, 0x922710, 0xa6221f, 0xffb550],
    [0x995035, 0x241527, 0x067655, 0x61ff8e],
    [0xe99867, 0xd4cede, 0x444755, 0xf6da84],
    [0xa76042, 0x180f1d, 0xda4908, 0xffb20a],
    [0xe59553, 0x331627, 0x263336, gold],
  ]
  // Mesh a sequence of fitted elliptical cross sections. Shared between fighters.
  function form(p, color, rows, exponent = 0.84) {
    const key = JSON.stringify([exponent, rows])
    if (!shapes.has(key)) {
      const xyz = [],
        index = [],
        rgb = [],
        sides = compact ? 24 : 32
      const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), exponent)
      rows.forEach(([y, w, d, z = 0, shade = 1, x = 0], r) => {
        for (let j = 0; j < sides; j++) {
          const a = (pi * 2 * j) / sides
          xyz.push(x + w * curve(Math.sin(a)), y, z + d * curve(Math.cos(a)))
          rgb.push(shade, shade, shade)
          if (r) {
            const u = (r - 1) * sides + j,
              v = (r - 1) * sides + ((j + 1) % sides)
            index.push(u, v, u + sides, v, v + sides, u + sides)
          }
        }
      })
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.setIndex(index)
      g.computeVertexNormals()
      shapes.set(key, g)
    }
    const m = mesh(p, shapes.get(key), color, 0, 0, 0)
    const k = 'shade' + color
    if (!materials.has(k))
      materials.set(k, new T.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.72 }))
    m.material = materials.get(k)
    return m
  }
  function buildHead(p, n) {
    const [skin, hair, jersey, trim] = styles[n]
    const head = rig(group(p, 0, 2.52, 0.23))
    const nose = new T.Color(skin).lerp(new T.Color(0xe94e35), 0.27).getHex()
    const shadow = new T.Color(skin).multiplyScalar(0.56).getHex()
    const beard = n === 1 || n === 3 || n === 5
    const eyes = rig(group(head)),
      shut = rig(group(head)),
      grin = rig(group(head)),
      grimace = rig(group(head))
    const face = form(
      head,
      skin,
      [
        [-0.84, 0.01, 0.01, 0.25, 0.5],
        [-0.784, 0.34, 0.36, beard ? 0.4 : 0.421, 0.65],
        [-0.715, 0.456, 0.493, beard ? 0.31 : 0.349, 0.72],
        [-0.637, 0.55, 0.575, beard ? 0.247 : 0.289, 0.83],
        [-0.543, 0.618, 0.641, 0.19, 0.79],
        [-0.42, 0.665, 0.698, 0.134, 0.88],
        [-0.25, 0.693, 0.731, 0.057, 0.96],
        [-0.095, 0.726, 0.718, 0.01],
        [0.066, 0.716, 0.676, -0.027, 0.83],
        [0.24, 0.748, 0.731, -0.027, 0.81],
        [0.42, 0.727, 0.711, -0.044, 0.95],
        [0.61, 0.639, 0.6, -0.058],
        [0.757, 0.431, 0.423, -0.076],
        [0.843, 0.01, 0.01, 0],
      ],
      0.88,
    )
    // Painted cheek warmth, eye socket occlusion and soft temple shading.
    face.geometry = face.geometry.clone()
    const { position, color } = face.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i)),
        y = position.getY(i),
        z = position.getZ(i)
      const rose =
        Math.exp(-(((x - 0.49) / 0.27) ** 2 + ((y + 0.14) / 0.185) ** 2)) *
        T.MathUtils.smoothstep(0.15, 0.55, z)
      const socket =
        Math.exp(-(((x - 0.301) / 0.218) ** 2 + ((y - 0.109) / 0.147) ** 2)) *
        T.MathUtils.smoothstep(0.1, 0.55, z)
      const value = color.getX(i) * (1 - 0.27 * socket)
      color.setXYZ(i, value * (1 + 0.075 * rose), value * (1 - 0.37 * rose), value * (1 - 0.205 * rose))
    }
    if (beard)
      form(
        head,
        hair,
        [
          [-0.987, 0.03, 0.03, 0.43, 0.48],
          [-0.898, 0.371, 0.4, 0.412, 0.67],
          [-0.732, 0.577, 0.593, 0.294, 0.9],
          [-0.49, 0.681, 0.72, 0.155],
          [-0.31, 0.722, 0.738, 0.105],
          [-0.184, 0.69, 0.683, 0.065],
          [-0.145, 0.01, 0.01, 0],
        ],
        0.8,
      )
    for (const s of [-1, 1]) {
      const ear = group(head, s * 0.713, -0.035, -0.054)
      ear.rotation.y = s * 0.48
      ear.rotation.z = -s * 0.305
      sculpt(ear, skin, 0, 0, 0, 0.159, 0.217, 0.112)
      sculpt(ear, nose, 0, 0.02, 0.07, 0.111, 0.145, 0.048)
      sculpt(ear, skin, 0, -0.059, 0.103, 0.071, 0.074, 0.032)
      const eye = group(head, s * 0.288, 0.087, 0.608)
      eye.rotation.y = s * 0.29
      const lid = group(eyes)
      lid.position.copy(eye.position)
      lid.rotation.copy(eye.rotation)
      const crease = group(shut)
      crease.position.copy(eye.position)
      crease.rotation.copy(eye.rotation)
      sweep(
        crease,
        ink,
        [
          [-s * 0.199, -0.026, 0.018, 0.001],
          [-s * 0.084, 0.019, 0.049, 0.026],
          [s * 0.049, 0.027, 0.046, 0.026],
          [s * 0.207, -0.041, -0.027, 0.002],
        ],
        [0, 1, 0],
      )
      sculpt(lid, shadow, 0, 0, -0.018, 0.244, 0.191, 0.093)
      sculpt(lid, white, 0, 0, 0.005, 0.215, 0.173, 0.1)
      sculpt(lid, ink, 0.058, 0, 0.087, 0.094, 0.119, 0.047)
      sculpt(lid, n === 0 ? 0x296f89 : 0x864723, 0.062, -0.006, 0.102, 0.079, 0.102, 0.042)
      sculpt(lid, 0x0d0a11, 0.066, 0.002, 0.123, 0.053, 0.083, 0.03)
      sculpt(lid, 0xffffff, 0.083, 0.043, 0.15, 0.025, 0.025, 0.013)
      sweep(
        eye,
        n === 3 ? hair : 0x301826,
        [
          [-s * 0.245, 0.091, 0.069, 0.014],
          [-s * 0.16, 0.102, 0.083, 0.073, 0.076],
          [s * 0.048, 0.185, 0.077, 0.089, 0.092],
          [s * 0.19, 0.206, 0.038, 0.06, 0.065],
          [s * 0.293, 0.151, -0.061, 0.004],
        ],
        [0, 1, 0],
      )
      if (n !== 4 && n !== 1)
        sweep(
          head,
          hair,
          [
            [s * 0.61, 0.54, 0.25, 0.115],
            [s * 0.684, 0.249, 0.21, 0.084, 0.098],
            [s * 0.657, 0.016, 0.27, 0.005],
          ],
          [0, 0, 1],
        )
      if (beard)
        sweep(
          head,
          hair,
          [
            [s * 0.68, 0.033, 0.246, 0.017],
            [s * 0.674, -0.235, 0.295, 0.147, 0.072],
            [s * 0.595, -0.507, 0.429, 0.173, 0.082],
            [s * 0.47, -0.716, 0.49, 0.01],
          ],
          [0, 0, 1],
        )
      sweep(
        ear,
        skin,
        [
          [-s * 0.065, -0.059, 0.077, 0.01],
          [-s * 0.086, 0.092, 0.081, 0.035],
          [s * 0.029, 0.153, 0.08, 0.041],
          [s * 0.102, 0.083, 0.074, 0.032],
          [s * 0.087, -0.048, 0.079, 0.005],
        ],
        [0, 0, 1],
      )
      if (n === 1 || n === 2)
        for (let k = 0; k < 3; k++)
          sculpt(
            head,
            shadow,
            s * (0.415 + k * 0.047),
            -0.132 + 0.029 * (k % 2),
            0.653 - k * 0.028,
            0.019,
            0.016,
            0.018,
          )
    }
    sculpt(head, nose, 0, -0.007, 0.708, 0.128, 0.202, 0.157)
    sculpt(head, nose, 0, -0.091, 0.794, 0.208, 0.136, 0.178)
    for (const s of [-1, 1]) sculpt(head, shadow, s * 0.11, -0.177, 0.867, 0.042, 0.026, 0.032)
    const lip = beard ? 0.888 : 0.846
    for (const [color, h, z] of [
      [ink, 0.108, lip],
      [white, 0.059, lip + 0.023],
    ]) {
      sweep(
        grimace,
        color,
        [
          [-0.287, -0.523, z - 0.069, 0.002],
          [-0.16, -0.475, z - 0.014, h * 0.78, 0.031],
          [0, -0.459, z, h, 0.038],
          [0.163, -0.481, z - 0.018, h * 0.77, 0.032],
          [0.296, -0.549, z - 0.073, 0.002],
        ],
        [0, 1, 0],
      )
    }
    for (const [color, h, z] of [
      [ink, 0.092, lip],
      [white, 0.049, lip + 0.022],
    ]) {
      sweep(
        grin,
        color,
        [
          [-0.323, -0.373, z - 0.087, 0.002],
          [-0.186, -0.429, z - 0.024, h * 0.77, 0.031],
          [0.043, -0.446, z, h, 0.036],
          [0.208, -0.401, z - 0.033, h * 0.75, 0.032],
          [0.332, -0.312, z - 0.099, 0.002],
        ],
        [0, 1, 0],
      )
    }
    if (n !== 2 && n !== 4)
      for (const s of [-1, 1]) {
        sweep(
          head,
          hair,
          [
            [0, -0.233, 0.841, 0.051],
            [s * 0.122, -0.241, 0.875, 0.111, 0.101],
            [s * 0.306, -0.285, 0.843, 0.089, 0.09],
            [s * 0.474, -0.239, 0.753, 0.054],
            [s * 0.521, -0.163, 0.706, 0.003],
          ],
          [0, 1, 0],
        )
      }
    if (n === 4) {
      sculpt(head, ink, 0, -0.704, 0.76, 0.211, 0.152, 0.093)
      for (const s of [-1, 1]) {
        const lens = group(head, s * 0.312, 0.077, 0.718)
        lens.rotation.y = s * 0.37
        box(lens, ink, 0, 0, 0, 0.635, 0.386, 0.109, 0.053)
        finish(box(lens, 0x182439, 0, 0.005, 0.056, 0.552, 0.291, 0.045, 0.022), 'eye')
        for (const [x, w] of [
          [-0.101, 0.048],
          [-0.021, 0.018],
        ])
          box(lens, 0x557180, x, 0.007, 0.08, w, 0.25, 0.006, 0.003).rotation.z = -0.42
        box(lens, gold, 0, 0.173, 0.041, 0.643, 0.045, 0.071, 0.019)
        sweep(head, ink, [
          [s * 0.589, 0.139, 0.634, 0.038],
          [s * 0.734, 0.145, 0.388, 0.041],
          [s * 0.762, 0.125, -0.021, 0.031],
          [s * 0.742, 0.068, -0.112, 0.01],
        ])
      }
      box(head, gold, 0, 0.172, 0.812, 0.181, 0.067, 0.06)
    }
    if (beard)
      for (let j = -4; j <= 4; j++) {
        const angle = j * 0.286,
          x = Math.sin(angle),
          z = Math.cos(angle)
        sweep(
          head,
          hair,
          [
            [0.68 * x, -0.39, 0.14 + 0.69 * z, 0.016],
            [0.654 * x, -0.588, 0.223 + 0.667 * z, 0.138, 0.081],
            [0.55 * x, -0.804 + 0.021 * Math.abs(j), 0.327 + 0.556 * z, 0.117, 0.093],
            [0.402 * x, -1.055 + 0.065 * Math.abs(j), 0.501 + 0.31 * z, 0.004],
          ],
          [z, 0, -x],
        )
      }
    if (n === 1) {
      for (let j = 0; j < 6; j++) {
        const z = 0.39 - j * 0.177,
          h = 1.168 - j * 0.061 + Math.sin(j * 2.25) * 0.033
        sweep(head, j % 2 ? 0xb53610 : 0xc44014, [
          [0, 0.44, z + 0.044, 0.18, 0.127],
          [0, 0.676, z + 0.028, 0.27, 0.202],
          [-0.036, h - 0.138, z - 0.061, 0.223, 0.165],
          [-0.092, h, z - 0.229, 0.074, 0.055],
          [-0.136, h + 0.095, z - 0.322, 0.002],
        ])
      }
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++)
          sweep(head, hair, [
            [s * 0.639, 0.406, -0.372 + j * 0.14, 0.005],
            [s * 0.72, 0.265, -0.245 + j * 0.135, 0.024],
            [s * 0.716, 0.172, -0.192 + j * 0.135, 0.002],
          ])
    } else if (n === 2) {
      for (let j = 0; j < 16; j++)
        sculpt(
          head,
          hair,
          0.55 * Math.cos(j * 2.4),
          0.658 + 0.077 * Math.cos(j * 1.6),
          0.5 * Math.sin(j * 2.4),
          0.32,
          0.337,
          0.313,
        )
      sculpt(head, hair, 0, 0.74, 0, 0.731, 0.48, 0.682)
    } else if (n !== 4) {
      sculpt(head, hair, 0, 0.55, -0.075, 0.787, 0.443, 0.749)
      if (n !== 5)
        for (let j = -2; j <= 2; j++) {
          const x = j * 0.249,
            z = 0.49 - j * j * 0.053,
            h = 1.128 - 0.044 * j * j
          sweep(head, hair, [
            [x, 0.47, z, 0.144, 0.139],
            [x - 0.03, 0.731, z + 0.034, 0.215, 0.199],
            [x - 0.095, h - 0.154, z - 0.055, 0.216, 0.23],
            [x - 0.102, h - 0.073, z - 0.33, 0.165, 0.172],
            [x + 0.065, h - 0.174, z - 0.644, 0.098, 0.112],
            [x + 0.17, h - 0.226, z - 0.76, 0.002],
          ])
        }
      if (n === 5) {
        form(
          head,
          gold,
          [
            [0.68, 0.735, 0.734, 0, 0.58],
            [0.72, 0.781, 0.778],
            [0.76, 0.752, 0.749],
            [0.921, 0.747, 0.746],
            [0.951, 0.758, 0.757],
            [0.97, 0.694, 0.693],
          ],
          1,
        )
        for (let j = 0; j < 10; j++) {
          const crest = group(head)
          crest.rotation.y = (pi * j) / 5
          form(
            crest,
            gold,
            [
              [0.904, 0.243, 0.054, 0.691],
              [0.969, 0.201, 0.057, 0.704],
              [1.09, 0.105, 0.05, 0.721],
              [1.199, 0.045, 0.045, 0.756],
              [1.208, 0.001, 0.001, 0.76],
            ],
            0.86,
          )
          sculpt(crest, gold, 0, 1.204, 0.751, 0.049, 0.049, 0.049)
          sculpt(crest, j % 2 ? 0xa32012 : 0x038789, 0, 0.866, 0.746, 0.064, 0.071, 0.032)
        }
      } else {
        form(
          head,
          jersey,
          [
            [0.339, 0.738, 0.756, -0.034],
            [0.355, 0.784, 0.786, -0.034],
            [0.528, 0.809, 0.821, -0.034],
            [0.55, 0.756, 0.756, -0.034],
          ],
          0.89,
        )
        form(
          head,
          trim,
          [
            [0.468, 0.815, 0.82, -0.034],
            [0.502, 0.816, 0.823, -0.034],
          ],
          0.89,
        )
      }
    }
    return { head, eyes, shut, grin, grimace }
  }

  function makeArm(p, n, s) {
    const [skin, , jersey, trim] = styles[n]
    const arm = group(p, s * 0.917, 1.52, 0)
    const build = [1, 1.035, 0.97, 0.98, 1.145, 1.095][n]
    const deform = makeRig(arm, skin, s, build)
    const mirror = group(arm)
    mirror.scale.x = s
    const sleeve = rig(group(mirror))
    const cloth = group(sleeve)
    cloth.rotation.z = -pi / 2
    cloth.scale.set(build, 1.19, build)
    form(
      cloth,
      jersey,
      [
        [-0.38, 0.035, 0.038],
        [-0.318, 0.239, 0.237],
        [-0.213, 0.366, 0.377],
        [-0.06, 0.441, 0.438],
        [0.092, 0.47, 0.473],
        [0.229, 0.459, 0.465],
        [0.316, 0.446, 0.452],
        [0.344, 0.411, 0.421],
        [0.342, 0.335, 0.325],
      ],
      0.96,
    )
    form(
      cloth,
      trim,
      [
        [0.228, 0.466, 0.47],
        [0.273, 0.462, 0.467],
      ],
      0.96,
    )
    form(
      cloth,
      white,
      [
        [0.288, 0.46, 0.464],
        [0.306, 0.456, 0.461],
      ],
      0.96,
    )
    const wrist = rig(group(mirror))
    form(
      wrist,
      jersey,
      [
        [-0.174, 0.265, 0.265, 0, 0.49],
        [-0.149, 0.344, 0.344],
        [-0.075, 0.346, 0.346],
        [0.089, 0.321, 0.321],
        [0.15, 0.267, 0.267],
        [0.17, 0.144, 0.144],
      ],
      1,
    )
    for (const h of [-0.11, -0.062, 0.087]) {
      const r = h < 0 ? 0.35 : 0.328
      form(
        wrist,
        trim,
        [
          [h, r, r],
          [h + 0.024, r, r],
        ],
        1,
      )
    }
    wrist.scale.set(0.84, 1, 0.84)
    return (reach, wind, t, aim) => {
      const e = s < 0 ? V(-0.133, -0.86, 0.159) : V(0.24, -1.037, -0.21),
        f = s < 0 ? V(-0.245, -0.249, 1.235) : V(-0.055, -1.126 - 0.16 * wind, 0.569)
      if (s < 0) {
        e.lerp(V(-0.67, -0.23, -0.52), wind).lerp(V(0.018, 0.22, 1.451), reach)
        f.lerp(V(-0.732, 0.58, -0.025), wind).lerp(V(0.482, 0.49, 3.244), reach)
        f.x -= 0.495 * Math.sin(pi * reach)
        f.y += 0.21 * Math.sin(pi * reach) + 0.035 * Math.sin(t)
      }
      if (s < 0 && aim) {
        arm.updateWorldMatrix(true, false)
        f.copy(arm.worldToLocal(aim.clone()))
        e.copy(f).multiplyScalar(0.45)
        e.y -= 0.53 * (1 - reach)
        e.x -= 0.33 * (1 - reach)
        e.z -= 0.12
      }
      deform(e, f, reach, wind, sleeve, wrist)
    }
  }
  function fighter(n, i, preview = false) {
    const [skin, , jersey, trim] = styles[n]
    const root = group(scene),
      body = rig(group(root))
    root.scale.x = i ? -1 : 1
    const shirt = form(
      body,
      jersey,
      [
        [-0.12, 0.856, 0.56, 0, 0.49],
        [0.147, 0.804, 0.534, 0, 0.74],
        [0.52, 0.823, 0.553, 0, 0.85],
        [0.847, 0.942, 0.614, 0.046, 0.88],
        [1.111, 1.05, 0.678, 0.062],
        [1.398, 1.122, 0.681, 0.035],
        [1.59, 1.043, 0.567, 0.005, 0.91],
        [1.735, 0.815, 0.447, 0, 0.79],
        [1.82, 0.52, 0.396, 0, 0.54],
        [1.85, 0.05, 0.05],
      ],
      0.841,
    )
    form(
      body,
      skin,
      [
        [1.478, 0.581, 0.49, 0.098, 0.78],
        [1.683, 0.673, 0.488, 0.128, 0.85],
        [1.87, 0.455, 0.45, 0.118, 0.63],
        [2.197, 0.48, 0.448, 0.161, 0.55],
      ],
      0.99,
    )
    jerseyPrint(shirt, n, i, jersey, trim)
    const arms = []
    for (const s of [-1, 1]) {
      const strap = form(body, trim, [
        [0.119, 0.057, 0.024, 0.432, 0.66, 0.599],
        [0.56, 0.075, 0.025, 0.423, 0.75, 0.66],
        [1.19, 0.078, 0.024, 0.443, 0.94, 0.892],
        [1.485, 0.073, 0.064, 0.378, 1, 0.92],
        [1.651, 0.068, 0.107, 0.253, 1, 0.853],
        [1.74, 0.041, 0.088, 0.081, 1, 0.789],
      ])
      strap.scale.x = s
      arms.push(makeArm(body, n, s))
    }
    form(
      body,
      0x20232b,
      [
        [-0.832, 0.73, 0.45],
        [-0.635, 0.879, 0.543],
        [-0.253, 0.896, 0.574],
        [-0.089, 0.844, 0.557],
        [0.063, 0.821, 0.553],
      ],
      0.76,
    )
    form(
      body,
      ink,
      [
        [-0.097, 0.84, 0.562],
        [-0.058, 0.892, 0.61],
        [0.07, 0.885, 0.605],
        [0.138, 0.88, 0.594],
        [0.174, 0.819, 0.553],
      ],
      0.79,
    )
    for (const y of [0.015, 0.079])
      form(
        body,
        trim,
        [
          [y, 0.894, 0.612],
          [y + 0.027, 0.893, 0.611],
        ],
        0.79,
      )
    for (const s of [-1, 1]) {
      sweep(body, trim, [
        [0, 1.323, 0.734, 0.034],
        [s * 0.35, 1.401, 0.699, 0.038],
        [s * 0.586, 1.595, 0.506, 0.039],
        [s * 0.603, 1.745, 0.314, 0.035],
        [s * 0.574, 1.796, 0.04, 0.008],
      ])
    }
    for (const s of [-1, 1]) {
      const leg = group(body, s * 0.452, -0.575, 0)
      leg.rotation.z = s * 0.094
      const shorts = 0x20232b
      form(
        leg,
        shorts,
        [
          [-0.651, 0.363, 0.391, 0, 0.52],
          [-0.632, 0.439, 0.469, 0, 0.68],
          [-0.566, 0.444, 0.475],
          [-0.381, 0.421, 0.474, 0, 0.79],
          [-0.214, 0.456, 0.501],
          [0.035, 0.467, 0.537],
          [0.285, 0.451, 0.525, 0, 0.75],
          [0.397, 0.382, 0.469, 0, 0.57],
        ],
        0.79,
      )
      form(
        leg,
        jersey,
        [
          [-0.607, 0.447, 0.475],
          [-0.521, 0.446, 0.483],
        ],
        0.79,
      )
      form(
        leg,
        trim,
        [
          [-0.532, 0.451, 0.486],
          [-0.507, 0.451, 0.486],
        ],
        0.79,
      )
      sweep(
        leg,
        jersey,
        [
          [s * 0.358, 0.444, 0.191, 0.017],
          [s * 0.414, 0.217, 0.227, 0.062, 0.032],
          [s * 0.406, -0.171, 0.264, 0.063, 0.029],
          [s * 0.382, -0.367, 0.243, 0.054, 0.024],
          [s * 0.389, -0.525, 0.235, 0.048, 0.019],
        ],
        [0.42 * s, 0, -0.8],
      )
      form(leg, 0x272829, [
        [-1.972, 0.27, 0.284],
        [-1.63, 0.304, 0.312],
        [-1.32, 0.334, 0.354],
        [-1.17, 0.314, 0.345, 0, 0.77],
        [-1.081, 0.32, 0.382, 0.028],
        [-0.918, 0.325, 0.381],
        [-0.47, 0.384, 0.428],
        [0, 0.423, 0.433],
      ])
      const contact = mesh(root, ball, ink, s * 0.64, -2.773, 0.137)
      contact.scale.set(0.567, 0.024, 0.774)
      contact.material = shade
      contact.castShadow = false
      box(leg, jersey, 0, -1.97, 0.127, 0.686, 0.453, 1.11, 0.198)
      box(leg, trim, 0, -2.14, 0.127, 0.702, 0.137, 1.119, 0.064)
      for (let j = 0; j < 3; j++)
        box(leg, white, 0, -1.787 + j * 0.036, 0.452 - j * 0.118, 0.313, 0.05, 0.05)
    }
    const { head, eyes, shut, grin, grimace } = buildHead(body, n)
    head.scale.set(n === 2 ? 0.94 : 1, n === 4 ? 1.07 : 1, 1)
    batch(root, (c) =>
      c === jersey || c === trim || c === 0x20232b
        ? 'knit'
        : c === gold
          ? 'steel'
          : c === white || c === 0xffffff
            ? 'eye'
            : 'matte',
    )
    return (t, reach, wind, recoil, fly, aim, duck = 0) => {
      root.position.set(
        preview ? 0 : (i ? 1 : -1) * ((hero ? 1.57 : 1.81) + fly * 5.2),
        fly * (4.1 - 7 * fly),
        0,
      )
      root.rotation.z = (i ? -1 : 1) * fly * 2.75
      body.rotation.y = hero
        ? 0.664
        : preview
          ? 0.39 * Math.sin(t * 0.51)
          : 0.718 + 0.503 * reach - 0.383 * wind - 0.21 * recoil
      body.rotation.z = 0.04 + 0.013 * Math.cos(t) + 0.15 * recoil - 0.233 * reach + 0.111 * wind
      body.position.y = Math.sin(t) * 0.036
      head.rotation.y = (hero ? 0.047 : preview ? 0 : 0.014) + 0.031 * Math.sin(t) - 0.9 * recoil
      head.rotation.x = 0.066 + 0.036 * Math.cos(t) - 0.43 * recoil
      head.rotation.z = 0.077 + recoil * 0.35
      grimace.visible = recoil > 0.18 || fly > 0
      grin.visible = !grimace.visible
      shut.visible = grimace.visible || t % 10 < 0.21
      eyes.visible = !shut.visible
      body.position.y -= duck * 0.32
      body.rotation.z += duck * 0.16 + wind * 0.14
      for (const arm of arms) arm(reach, wind, t, aim)
    }
  }

  const shade = new T.MeshBasicMaterial({
    color: 0x060514,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  const base = group(scene)
  const brass = 0xe6a953,
    steel = 0x46505a,
    iron = 0x23252c,
    walnut = 0x925434
  const hardware = (c) =>
    c === walnut ? 'oak' : [brass, steel, iron, gold].includes(c) ? 'steel' : 'hide'
  const rivet = new T.SphereGeometry(1, 8, 6)
  function stud(parent, x, y, z, r) {
    mesh(parent, rivet, brass, x, y, z).scale.setScalar(r)
  }
  for (let j = -8; j <= 8; j++) box(base, walnut, 0, -2.865, j * 0.542, 11.76, 0.162, 0.539, 0.022)
  for (const s of [-1, 1]) {
    const post = group(base, s * 4.218, 0, -1.62)
    const team = s < 0 ? 0x125963 : 0x852624
    disk(post, iron, 0, -0.824, 0, 0.132, 3.911)
    disk(post, brass, 0, 1.117, 0, 0.146, 0.069)
    box(post, team, 0, 0.061, 0.099, 0.411, 1.915, 0.385, 0.134)
    for (const y of [-0.739, 0.019, 0.782]) {
      box(post, iron, 0, y, 0.094, 0.428, 0.121, 0.396, 0.052)
      stud(post, 0, y, 0.293, 0.036)
      disk(post, steel, 0, y, -0.177, 0.124, 0.173)
      sweep(
        base,
        team,
        [
          [s * 4.22, y, -1.62, 0.043],
          [s * 4.36, y - 0.042, -0.61, 0.043],
          [s * 5.7, y - 0.37, 2, 0.047],
          [s * 7.9, y - 0.65, 3, 0.047],
        ],
        [0, 1, 0],
      )
    }
  }
  for (const y of [-0.739, 0.019, 0.782]) {
    sweep(
      base,
      y > 0.4 ? 0x954335 : 0x514540,
      [
        [-4.22, y, -1.69, 0.048],
        [-2.8, y - 0.059, -2.04, 0.046],
        [0, y - 0.113, -2.21, 0.046],
        [2.8, y - 0.059, -2.04, 0.046],
        [4.22, y, -1.69, 0.048],
      ],
      [0, 1, 0],
    )
  }
  batch(base, hardware)
  base.traverse((m) => (m.castShadow = false))
  // Ringside pennants for the three higher divisions.
  const flags = group(base)
  const honours = []
  for (let rank = 0; rank < 3; rank++) {
    const pair = group(flags)
    for (const side of [-1, 1]) {
      const flag = group(pair, side * 4.21, 1.08, -1.65)
      const fabric = side < 0 ? 0x124b5c : 0x85232c
      disk(flag, iron, 0, 0.812, 0, 0.039, 1.64)
      const cross = disk(flag, brass, 0, 1.55, 0, 0.039, 1.07)
      cross.rotation.z = pi / 2
      for (const s of [-1, 1]) stud(flag, s * 0.522, 1.55, 0, 0.054)
      form(
        flag,
        fabric,
        [
          [0.13, 0.006, 0.02, 0.08],
          [0.39, 0.443, 0.03, 0.079],
          [1.23, 0.443, 0.045, 0.099],
          [1.56, 0.443, 0.031, 0.044],
        ],
        0.28,
      )
      for (let j = 0; j <= rank; j++)
        for (const d of [-1, 1]) {
          const stripe = box(flag, brass, 0.163 * d, 1.12 - 0.211 * j, 0.154, 0.401, 0.068, 0.025, 0.01)
          stripe.rotation.z = d * 0.45
        }
    }
    batch(pair, hardware)
    honours.push(pair)
  }
  const table = group(scene)
  function lathe(color, profile) {
    mesh(
      table,
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        64,
      ),
      color,
      0,
      0,
      0,
    )
  }
  lathe(iron, [
    [1, -2.79],
    [1, -2.63],
    [0.78, -2.54],
    [0.666, -2.33],
    [0.638, 0.63],
    [0.679, 0.811],
    [0.917, 0.896],
    [0.919, 0.937],
  ])
  lathe(walnut, [
    [0.669, -2.312],
    [0.669, 0.629],
    [0.65, 0.681],
  ])
  for (let j = 0; j < 16; j++) {
    const brace = group(table)
    brace.rotation.y = ((j + 0.5) * pi) / 8
    box(brace, iron, 0, -0.817, 0.661, 0.068, 2.978, 0.054, 0.021)
    stud(brace, 0, 0.532, 0.689, 0.03)
  }
  lathe(steel, [
    [0.617, 0.673],
    [0.709, 0.706],
    [0.736, 0.768],
    [0.74, 0.866],
    [0.981, 0.886],
    [1.042, 0.931],
    [1.042, 1.101],
    [1.013, 1.127],
    [0.942, 1.128],
  ])
  lathe(brass, [
    [1.038, 0.933],
    [1.057, 0.949],
    [1.057, 0.982],
    [1.036, 0.993],
  ])
  lathe(walnut, [
    [0.977, 1.101],
    [1.018, 1.125],
    [1.018, 1.192],
    [0.991, 1.214],
    [0, 1.214],
  ])
  lathe(0x36212a, [
    [0.942, 1.215],
    [0.91, 1.244],
    [0, 1.244],
  ])
  for (let j = 0; j < 28; j++) {
    const angle = (j * pi) / 14
    stud(table, 1.038 * Math.sin(angle), 1.052, 1.038 * Math.cos(angle), 0.024)
  }
  for (const s of [-1, 1]) {
    const pad = group(table, s * 0.564, 1.281, 0)
    pad.rotation.y = 0.097 * s
    box(pad, iron, 0, -0.018, 0, 0.514, 0.074, 0.927, 0.037)
    box(pad, s > 0 ? 0xac2622 : 0x047180, 0, 0.036, 0, 0.489, 0.129, 0.892, 0.064)
    box(pad, s > 0 ? 0xf78e56 : 0x56ccb8, 0, 0.012, 0, 0.495, 0.015, 0.895, 0.007)
  }
  const plaque = group(table, 0, 0.364, 0.703)
  for (const [z, r, color] of [
    [0, 0.514, brass],
    [0.018, 0.471, iron],
  ]) {
    const backing = mesh(plaque, new T.CylinderGeometry(r, r, 0.066, 8), color, 0, 0, z)
    backing.rotation.x = pi / 2
  }
  for (const s of [-1, 1]) stud(plaque, s * 0.377, 0, 0.06, 0.029)
  const bolt = new T.Shape()
  bolt.moveTo(0.046, 0.37)
  for (const [x, y] of [
    [-0.24, -0.05],
    [-0.056, -0.05],
    [-0.137, -0.36],
    [0.24, 0.083],
    [0.064, 0.083],
    [0.184, 0.37],
  ])
    bolt.lineTo(x, y)
  bolt.closePath()
  mesh(
    table,
    new T.ExtrudeGeometry(bolt, {
      depth: 0.028,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      bevelSegments: 2,
    }),
    gold,
    0,
    0.401,
    0.768,
  )
  batch(table, hardware)
  const sparks = new T.InstancedMesh(new T.ConeGeometry(0.038, 0.303, 5), new T.MeshBasicMaterial(), 16)
  const particle = new T.Object3D()
  sparks.frustumCulled = false
  for (let j = 0; j < sparks.count; j++) sparks.setColorAt(j, new T.Color(j % 3 ? 0xffc235 : 0xfff6df))
  scene.add(sparks)
  let players = [],
    elapsed = 2,
    aspect = 1,
    hero = false
  window.setQuality = (value) => {
    quality = value || (compact ? 1 : devicePixelRatio > 1 ? 2 : 3)
    renderer.shadowMap.enabled = quality !== 1
    key.castShadow = quality !== 1
    key.shadow.map?.dispose()
    key.shadow.map = null
    key.shadow.mapSize.setScalar(quality === 3 ? 1024 : 512)
    sparks.count = [0, 5, 10, 16][quality]
    resize()
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    aspect = w / h
    renderer.setPixelRatio(
      Math.min(
        [0, 1.15, 1.5, 2][quality],
        devicePixelRatio * (quality === 1 ? 0.83 : 1),
        Math.sqrt([0, 590000, 1200000, 2025000][quality] / (w * h)),
      ),
    )
    renderer.setSize(w, h, false)
    const height = Math.max(6.56, 6.28 / aspect)
    camera.top = height * 0.5
    camera.bottom = -camera.top
    camera.right = height * 0.5 * aspect
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }
  window.setQuality(quality)
  new ResizeObserver(resize).observe(canvas)
  resize()
  window.drawArena = (ids) => {
    resize()
    while (scene.children.at(-1)?.name === 'player') {
      const root = scene.children.at(-1)
      root.traverse((m) => {
        if (m.userData.dynamic) m.geometry.dispose()
        if (m.isSkinnedMesh) m.skeleton.dispose()
      })
      scene.remove(root)
    }
    base.visible = table.visible = ids.length === 2
    const division =
      typeof league === 'function' && document.body.dataset.screen === 'bout' && !duo ? league() : 0
    honours.forEach((g, i) => (g.visible = division === i + 1))
    document.body.dataset.division = division
    key.color.setHex([0xffe8d1, 0xffd5ad, 0xd3eaff, 0xffdfaa][division])
    players = ids.map((n, i) => {
      const palette = styles[n]
      if (i === 1 && ids[0] === n) styles[n] = [palette[0], palette[1], 0x12566a, 0xffcb29]
      const model = fighter(n, i, !table.visible)
      styles[n] = palette
      return model
    })
    scene.children.slice(-ids.length).forEach((o) => (o.name = 'player'))
    window.renderGame('idle', 0, 0, false, false, 0)
  }
  window.renderGame = (phase, time, actor, ko, perfect, dt, shake = true) => {
    hero = document.body.dataset.screen === 'home'
    elapsed += dt * 0.003
    const hands =
      typeof gesture === 'undefined' || document.body.dataset.screen !== 'bout' ? null : gesture
    const pose = hands?.pose()
    const hit = phase === 'hit' && (!hands || damage > 0),
      strike = phase === 'swing'
    const p = hit ? Math.max(0, 1 - time / 365) : 0
    const q = strike ? Math.min(1, time / 370) : 0
    const reach = pose
      ? pose.reach
      : hit
        ? Math.min(1, p * p * 1.52)
        : Math.max(0, (q - 0.54) / 0.46) ** 2
    const wind = pose ? pose.wind : Math.sin(Math.min(1, q * 1.12) * pi)
    const recoil = hit ? Math.sin(Math.min(1, time / 450) * pi) ** 0.6 : 0
    const fly = hit && ko ? Math.min(1, time / 838) : 0
    players.forEach((f, i) =>
      f(
        elapsed + i * 3,
        i === actor ? reach : 0,
        i === actor ? wind : 0,
        i === actor ? 0 : recoil,
        i === actor ? 0 : fly,
        i === actor && pose ? V(pose.x, 1.58 - pose.y - 0.18, 1.4 - reach * 0.17) : null,
        i === 0 && hands ? Math.sin(pi * hands.duck) : 0,
      ),
    )
    const side = actor ? -1 : 1
    const intensity = perfect || ko ? 1 : 0.54
    camera.zoom =
      (table.visible ? 1 : Math.max(0.83, 0.57 / aspect)) +
      (phase === 'aim' ? 0 : intensity * (0.065 * wind + 0.093 * reach + 0.04 * recoil))
    if (pose?.zoom) camera.zoom = pose.zoom
    camera.position.x = Number(shake) * 0.092 * p * Math.sin(time * 0.106) * intensity
    camera.position.y =
      3.8 -
      Math.max(0, 1 - aspect) * 1.45 +
      Number(shake) * 0.078 * p * Math.cos(time * 0.071) * intensity
    if (!table.visible) camera.position.y = 4.05
    if (hero) {
      const portrait = aspect <= 1
      const w = camera.right * 2
      camera.zoom = portrait ? Math.min(1.29, camera.top * 0.279) : Math.min(1.74, w * 0.106)
      camera.position.x = portrait ? 0 : (-w * 0.176) / camera.zoom
      camera.position.y = portrait ? 4.63 - (0.267 * camera.top * 2) / camera.zoom : 4.29
    }
    camera.updateProjectionMatrix()
    flash.position.set(side, 2.4, 1.4)
    flash.intensity = (quality === 1 ? 0.72 : 2.1) * Math.pow(p, 6)
    sparks.visible = p > 0
    if (p) {
      for (let j = 0; j < sparks.count; j++) {
        const a = j * 2.4,
          r = 0.22 + (1 - p * p) * (0.78 + (j % 5) * 0.293) * intensity
        particle.position.set(
          side * 1.16 + Math.cos(a) * r,
          2.47 + Math.sin(a) * r - (1 - p) ** 2,
          1.65,
        )
        particle.scale.setScalar(p * (0.85 + (j % 3) * 0.24))
        particle.rotation.z = a - pi / 2
        particle.updateMatrix()
        sparks.setMatrixAt(j, particle.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  if (import.meta.envBake) {
    window.bake = (id, pose) => {
      window.drawArena([id, (id + 1) % 6])
      table.visible = false
      base.visible = false
      scene.children.at(-1).visible = false
      players[0](2, ...pose)
      camera.position.set(-1.81, 2.72, 16)
      camera.left = -3.65
      camera.right = 3.65
      camera.top = 3.65
      camera.bottom = -3.65
      camera.zoom = 1
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(1)
      renderer.setSize(512, 512, false)
      renderer.render(scene, camera)
      return canvas.toDataURL('image/webp', 0.88)
    }
  }
}
try {
  init()
} catch (e) {
  console.warn('3D', e)
}
