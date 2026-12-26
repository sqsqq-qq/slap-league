import * as T from 'three'
import file from './assets/arm.glb'

// The packer emits a single tightly packed skinned primitive. Decode synchronously,
// including for the offline file, before the first drawArena or poster capture.
function armAsset(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const length = view.getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)))
  const primitive = gltf.meshes[0].primitives[0],
    attr = primitive.attributes
  function buffer(i) {
    const a = gltf.accessors[i],
      v = gltf.bufferViews[a.bufferView]
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType]
    return new Type(
      bytes.buffer,
      bytes.byteOffset + 28 + length + v.byteOffset,
      v.byteLength / Type.BYTES_PER_ELEMENT,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(buffer(attr.POSITION), 3))
  geo.setAttribute('skinWeight', new T.BufferAttribute(buffer(attr.WEIGHTS_0), 4))
  geo.setAttribute('skinIndex', new T.BufferAttribute(buffer(attr.JOINTS_0), 4))
  geo.setIndex(new T.BufferAttribute(buffer(primitive.indices), 1))
  const vertices = geo.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i)
    const bicep = 1 - T.MathUtils.smoothstep(x, 0.36, 0.48)
    const y = vertices.getY(i) + 0.019 * bicep - 1.455,
      z = vertices.getZ(i) + 0.012 * bicep + 0.065
    const radius = Math.hypot(y, z)
    const cuff = Math.min(1, 0.073 / radius)
    const scale =
      1 +
      (cuff - 1) * (1 - T.MathUtils.smoothstep(x, 0.332, 0.369)) +
      0.19 * Math.exp(-(((x - 0.704) / 0.038) ** 2))
    vertices.setY(i, 1.455 + y * scale)
    vertices.setZ(i, -0.065 + z * scale)
  }
  geo.computeVertexNormals()
  // Weld normals across the source character's UV seams.
  const sums = new Map(),
    normal = geo.attributes.normal,
    pos = geo.attributes.position,
    colors = []
  const key = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)].join()
  for (let i = 0; i < pos.count; i++) {
    const k = key(i)
    if (!sums.has(k)) sums.set(k, new T.Vector3())
    sums.get(k).add(new T.Vector3().fromBufferAttribute(normal, i))
    const x = pos.getX(i),
      t = T.MathUtils.smoothstep(x, 0.696, 0.91)
    const ao = 0.72 + 0.28 * T.MathUtils.smoothstep(x, 0.24, 0.323)
    colors.push(ao, ao * (1 - 0.13 * t), ao * (1 - 0.07 * t))
  }
  for (let i = 0; i < pos.count; i++) normal.setXYZ(i, ...sums.get(key(i)).normalize().toArray())
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const skin = gltf.skins[0],
    inv = buffer(skin.inverseBindMatrices)
  const joints = skin.joints.map((k) => new T.Vector3(...gltf.nodes[k].translation))
  const inverses = skin.joints.map((_, i) => new T.Matrix4().fromArray(inv, 16 * i))
  return { geo, joints, inverses }
}
const { geo, joints, inverses } = armAsset(file)
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1)
const palm = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(Y, Z, X))
const materials = new Map()
export function makeRig(parent, skin, side, build) {
  if (!materials.has(skin))
    materials.set(
      skin,
      new T.MeshStandardMaterial({ color: skin, roughness: 0.72, vertexColors: true }),
    )
  const mesh = new T.SkinnedMesh(geo, materials.get(skin))
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  mesh.scale.x = side
  parent.add(mesh)
  const bones = joints.map(() => new T.Bone())
  for (let i = 0; i < bones.length; i++) {
    const bone = bones[i]
    if (i < 3) mesh.add(bone)
    else {
      const parentIndex = (i - 3) % 4 === 0 ? 2 : i - 1
      bones[parentIndex].add(bone)
      bone.position.subVectors(joints[i], joints[parentIndex])
    }
  }
  mesh.bind(new T.Skeleton(bones, inverses), new T.Matrix4())
  const [upper, lower, hand] = bones
  const e = new T.Vector3(),
    f = new T.Vector3(),
    u = e.clone(),
    v = e.clone(),
    rotation = new T.Euler()
  const curl = new T.Euler()
  return (elbow, tip, reach, wind, sleeve, wrist) => {
    e.copy(elbow)
    e.x *= side
    f.copy(tip)
    f.x *= side
    u.copy(e).normalize()
    v.subVectors(f, e).normalize()
    f.addScaledVector(v, side < 0 ? -0.2 : -0.104)
    upper.quaternion.setFromUnitVectors(X, u)
    upper.scale.set(e.length() / 0.251, 5.25 * build, 5.15 * build)
    lower.position.copy(e)
    lower.quaternion.setFromUnitVectors(u, v).multiply(upper.quaternion)
    lower.scale.set(f.distanceTo(e) / 0.243, 5.3 * build, 5.6 * build)
    sleeve.quaternion.copy(upper.quaternion)
    wrist.position.copy(f).addScaledVector(v, -0.096)
    wrist.quaternion.setFromUnitVectors(Y, v)
    hand.position.copy(f)
    hand.quaternion
      .setFromEuler(
        rotation.set(
          side < 0 ? 0.12 - reach * 0.39 : 0.57,
          side < 0 ? 0.52 + reach * 1.98 : 2.26,
          side < 0 ? 0.29 - reach * 0.29 : 0.38,
          'YXZ',
        ),
      )
      .multiply(palm)
    hand.scale.set(4.39, 7.47, 6.96)
    for (let i = 3; i < 23; i++) {
      const finger = Math.floor((i - 3) / 4),
        link = (i - 3) % 4
      const spread = [0.082, 0.025, -0.13, -0.062, 0.018][finger]
      const bend = side < 0 ? (0.11 + 0.032 * finger) * (1 - reach - wind) : [0.91, 1.14, 0.6, 0][link]
      bones[i].quaternion.setFromEuler(
        curl.set(0, link === 0 ? -spread : 0, finger === 4 ? (side < 0 ? -0.035 : -0.21) : -bend),
      )
    }
  }
}
