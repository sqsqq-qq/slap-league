// Usage: node tools/prepare-arm.mjs path/to/Superhero_Male_FullBody.gltf
// Rig and topology by Quaternius (CC0). Keep the weighted left arm, mirror it at runtime.
import fs from 'node:fs'
import path from 'node:path'
import { Matrix4, Vector3 } from 'three'
const source = process.argv[2],
  g = JSON.parse(fs.readFileSync(source, 'utf8'))
const input = fs.readFileSync(process.argv[3] || path.resolve(path.dirname(source), g.buffers[0].uri))
function read(id) {
  const a = g.accessors[id],
    v = g.bufferViews[a.bufferView],
    type = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType]
  return new type(
    input.buffer,
    input.byteOffset + v.byteOffset + (a.byteOffset || 0),
    a.count * { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
  )
}
const skin = g.skins[0],
  prim = g.meshes[2].primitives[0],
  at = prim.attributes
const p = read(at.POSITION),
  j = read(at.JOINTS_0),
  w = read(at.WEIGHTS_0),
  ix = read(prim.indices),
  bind = read(skin.inverseBindMatrices)
const names = skin.joints.map((i) => g.nodes[i].name)
const start = names.indexOf('upperarm_l'),
  end = names.indexOf('thumb_04_leaf_l')
if (start !== 8 || end !== 30) throw Error('Unexpected armature')
const nodes = [],
  inv = []
for (let i = start; i <= end; i++) {
  const v = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(bind, 16 * i).invert())
  nodes.push({ name: names[i], translation: v.toArray() })
  inv.push(...new Matrix4().makeTranslation(-v.x, -v.y, -v.z).elements)
}
const remap = new Map(),
  vertices = [],
  weights = [],
  joints = [],
  indices = []
for (let i = 0; i < ix.length; i += 3) {
  const face = ix.subarray(i, i + 3)
  if (face.some((k) => p[k * 3] < 0.217)) continue
  for (const k of face) {
    if (!remap.has(k)) {
      remap.set(k, vertices.length / 3)
      vertices.push(...p.subarray(3 * k, 3 * k + 3))
      for (let b = 0; b < 4; b++) {
        const n = k * 4 + b
        joints.push(j[n] < start || j[n] > end ? 0 : j[n] - start)
        weights.push(w[n])
      }
    }
    indices.push(remap.get(k))
  }
}
const chunks = [],
  bufferViews = [],
  accessors = []
let size = 0
function write(array, type, componentType, components) {
  const k = chunks.length
  bufferViews.push({ buffer: 0, byteOffset: size, byteLength: array.byteLength })
  const item = { bufferView: k, componentType, count: array.length / components, type }
  if (type === 'VEC3')
    for (const [key, fn] of [
      ['min', Math.min],
      ['max', Math.max],
    ])
      item[key] = [0, 1, 2].map((n) => fn(...array.filter((_, i) => i % 3 === n)))
  accessors.push(item)
  const block = Buffer.alloc((array.byteLength + 3) & ~3)
  Buffer.from(array.buffer).copy(block)
  chunks.push(block)
  size += block.length
  return k
}
const attributes = {
  POSITION: write(new Float32Array(vertices), 'VEC3', 5126, 3),
  JOINTS_0: write(new Uint8Array(joints), 'VEC4', 5121, 4),
  WEIGHTS_0: write(new Float32Array(weights), 'VEC4', 5126, 4),
}
const mesh = {
  primitives: [{ attributes, indices: write(new Uint16Array(indices), 'SCALAR', 5123, 1) }],
}
const rig = {
  joints: nodes.map((_, i) => i),
  inverseBindMatrices: write(new Float32Array(inv), 'MAT4', 5126, 16),
}
rig.skeleton = nodes.length
nodes.push({ name: 'Rig', children: rig.joints }, { mesh: 0, skin: 0, name: 'Arm' })
const gltf = {
  asset: {
    version: '2.0',
    copyright: 'Quaternius CC0, Universal Base Characters, adapted for Slap League',
  },
  scene: 0,
  scenes: [{ nodes: [rig.skeleton, rig.skeleton + 1] }],
  nodes,
  skins: [rig],
  meshes: [mesh],
  buffers: [{ byteLength: size }],
  bufferViews,
  accessors,
}
const json = Buffer.from(JSON.stringify(gltf)),
  text = Buffer.alloc((json.length + 3) & ~3, 32)
json.copy(text)
const ints = (...ns) => Buffer.from(new Uint32Array(ns).buffer)
const out = Buffer.concat([
  ints(0x46546c67, 2, 28 + text.length + size, text.length, 0x4e4f534a),
  text,
  ints(size, 0x004e4942),
  ...chunks,
])
fs.writeFileSync('assets/arm.glb', out)
console.log(vertices.length / 3, indices.length / 3, out.length)
