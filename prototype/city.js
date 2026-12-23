import * as T from 'three'
import { xs, clamp } from './sim.js'

export function city(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  let dirty = true
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-60, 60, 40, -40, 0.1, 500)
  scene.background = new T.Color(0x1c2638)
  scene.add(new T.HemisphereLight(0xc7d8ff, 0x686682, 1.62))
  const moon = new T.DirectionalLight(0xffe9ca, 1.85)
  moon.position.set(-40, 70, -22)
  scene.add(moon)
  const dummy = new T.Object3D(),
    color = new T.Color()
  const cube = new T.BoxGeometry(),
    ball = new T.IcosahedronGeometry(1, 0),
    round = new T.CylinderGeometry(1, 1, 1, 8)
  const matte = new T.MeshLambertMaterial({ flatShading: true }),
    bright = new T.MeshBasicMaterial()
  function batch(geo, material, n) {
    let mesh = new T.InstancedMesh(geo, material, n)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    function add(x, y, z, w, h, d, c, yaw = 0, tilt = 0, roll = 0) {
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.rotation.set(tilt, yaw, roll)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, color.set(c))
    }
    add.reset = () => {
      mesh.count = 0
    }
    add.flush = () => {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    return add
  }
  const box = batch(cube, matte, 30000),
    rock = batch(ball, matte, 4500),
    lit = batch(cube, bright, 16000),
    pole = batch(round, matte, 2000)
  const tex = document.createElement('canvas')
  tex.width = tex.height = 128
  const ctx = tex.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [i, a] of [
    [0, 1],
    [0.14, 0.52],
    [0.5, 0.15],
    [1, 0],
  ])
    grad.addColorStop(i, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const glowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(tex),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const quad = new T.PlaneGeometry()
  const glow = batch(quad, glowMat, 1500)
  let seed = 3123
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  box(0, -0.26, 0, 350, 0.5, 260, 0x333c50)
  const white = 0x969dac,
    yellow = 0xdca35b
  for (let x of xs) {
    for (let side of [-1, 1]) {
      for (let offset of [0.24, 9.65]) box(x + offset * side, 0.018, 0, 0.12, 0.022, 190, yellow)
      for (let offset of [3.4, 6.6])
        for (let z = -88; z < 90; z += 5)
          if (z < -31 || z > -8) box(x + offset * side, 0.02, z, 0.11, 0.025, 2.45, white)
      for (let z of [-37, 6, 35, 62]) {
        let X = x + side * 4.9
        box(X, 0.03, z, 0.28, 0.02, 2.9, white)
        for (let s of [-1, 1])
          box(X + s * 0.34, 0.03, z + side * 0.97, 0.27, 0.022, 1.15, white, s * side * -0.69)
      }
    }
    for (let i = -12; i <= 12; i++)
      for (let z of [-30, -7, 29]) box(x + i * 0.77, 0.03, z, 0.38, 0.02, 3.25, white)
    for (let z of [-32.4, -4.6, 26.6]) box(x, 0.035, z, 19.6, 0.023, 0.32, white)
  }
  box(0, 0.05, -18, 240, 0.04, 17, 0x343c4e)
  for (let z of [-18.18, -17.82]) box(0, 0.085, z, 240, 0.025, 0.13, yellow)
  for (let z of [-21.6, -14.4])
    for (let x = -100; x < 100; x += 5) box(x, 0.085, z, 2.5, 0.025, 0.12, white)
  function tree(x, z) {
    let h = 2.4 + rand() * 1.8
    pole(x, h / 2, z, 0.14, h, 0.14, 0x473e37)
    for (let j = 0; j < 4; j++)
      rock(
        x + rand() * 1.7 - 0.85,
        h + rand() * 1.3,
        z + rand() * 1.7 - 0.85,
        1.45,
        1.7,
        1.45,
        pick([0x265653, 0x224946, 0x376154, 0x1e393e]),
        rand(),
      )
    box(x, 0.23, z, 1.65, 0.12, 1.65, 0x1b2e37)
  }
  function lamp(x, z, s) {
    pole(x, 3, z, 0.085, 6, 0.085, 0x222b39)
    box(x + s * 0.87, 6, z, 1.8, 0.11, 0.14, 0x3f485c)
    lit(x + s * 1.64, 5.94, z, 0.95, 0.18, 0.42, 0xffe9ad)
    glow(x + s * 1.64, 6.1, z, 5, 5, 1, 0xffa455, 0, -1)
    glow(x + s * 2, 0.12, z, 17, 18, 1, 0xab7339, 0, -Math.PI / 2)
  }
  function building(x, z, w, d, h) {
    const wall = pick([0x3d485f, 0x485569, 0x29384b, 0x505465, 0x354354])
    box(x, h / 2, z, w, h, d, wall)
    box(x, h, z, w + 0.4, 0.5, d + 0.4, 0x667086)
    box(x, h + 0.28, z, w - 0.6, 0.2, d - 0.6, 0x3b4255)
    for (let i = 0; i < 4; i++) {
      let X = x + (rand() - 0.5) * (w - 3),
        Z = z + (rand() - 0.5) * (d - 3)
      box(X, h + 0.73, Z, 1.7, 0.85, 2.1, 0x788193)
      pole(X, h + 1.2, Z, 0.6, 0.1, 0.6, 0x263143)
    }
    for (let s of [-1, 1]) {
      box(x + (s * w) / 2, 1.65, z, 0.14, 2.95, d - 0.5, 0x182339)
      box(x, 1.65, z + (s * d) / 2, w - 0.5, 2.95, 0.14, 0x182339)
      lit(x + s * (w / 2 + 0.08), 2.96, z, 0.19, 0.17, d - 0.5, 0xeac288)
      for (let y = 4; y < h - 0.4; y += 2.3) {
        let light = () => (rand() < 0.29 ? pick([0xf8d590, 0xf4b26f, 0xb5def5, 0x7892aa]) : 0x1c2a40)
        for (let a = -d / 2 + 1; a < d / 2 - 0.5; a += 1.65)
          lit(x + (s * w) / 2, y, z + a, 0.12, 1.25, 1.22, light())
        for (let a = -w / 2 + 1; a < w / 2 - 0.5; a += 1.65)
          lit(x + a, y, z + (s * d) / 2, 1.22, 1.25, 0.12, light())
      }
    }
  }
  for (let x of [-72, -54, -18, 18, 54, 72]) {
    for (let [z, d] of [
      [-56, 58],
      [41, 63],
    ]) {
      box(x, 0.08, z, 15.7, 0.24, d, 0x727987)
      for (let s of [-1, 1]) {
        box(x + s * 7.7, 0.22, z, 0.26, 0.11, d, 0xadb1b6)
        for (let i = 3; i < d - 1; i += 5.6) tree(x + s * 6.42, z - d / 2 + i)
        for (let i = 1; i < d; i += 16) lamp(x + s * 7.43, z - d / 2 + i, s)
      }
      for (let i = 8; i < d - 4; i += 15)
        if (Math.abs(x) > 20 || (i > 14 && z > 0) || (z < 0 && i < 26))
          building(x, z - d / 2 + i, 9.5, 13.9, Math.abs(x) > 20 ? 9 + rand() * 16 : 6 + rand() * 6)
    }
    box(x, 0.11, 0, 15.6, 0.22, 19.3, 0x747c8a)
    building(x, 1, 9.8, 12, Math.abs(x) > 20 ? (x < 0 ? 14 : 10) : x < 0 ? 9 : 5.5)
    for (let s of [-1, 1]) {
      for (let z of [-6, -1, 5, 14, 20]) tree(x + s * 6.4, z)
      lamp(x + s * 7.45, -8, s)
      lamp(x + s * 7.45, 7, s)
    }
  }
  // Palace wall and stacked tiled roofs at the north end.
  for (let s of [-1, 1]) {
    box(40 * s, 1.75, -46, 58, 3.5, 2, 0xaaa39a)
    box(40 * s, 3.65, -46, 58, 0.55, 2.5, 0x243246)
  }
  box(0, 2.1, -46, 23, 4.2, 7, 0xb3a99c)
  for (let x of [-6, 0, 6]) {
    box(x, 1.25, -42.42, 3.2, 2.5, 0.21, 0x191b28)
    pole(x, 2.45, -42.42, 1.6, 0.2, 1.6, 0x191b28, 0, Math.PI / 2)
  }
  for (let j = 0; j < 2; j++) {
    let y = 4.3 + j * 4.5,
      w = 20 - j * 4
    box(0, y + 1.25, -46, w, 2.5, 6, 0x863b30)
    for (let x = -w / 2; x <= w / 2; x += 2) {
      box(x, y + 1.2, -42.88, 0.3, 2.55, 0.42, 0xc95237)
      lit(x + 0.88, y + 1.26, -42.96, 1.2, 1.4, 0.1, 0xffc76e)
    }
    box(0, y + 2.55, -46, w + 2, 0.5, 8, 0x227568)
    for (let i = 0; i < 8; i++)
      box(0, y + 2.96 + i * 0.24, -46, w + 4 - i * 0.83, 0.29, 10 - i * 1.13, 0x1c3041)
    for (let s of [-1, 1]) box(s * (w / 2 + 1), y + 3.25, -46, 3, 0.6, 10, 0x223547, 0, 0, s * 0.3)
  }
  function bus(B, L, G, x, z, yaw) {
    function part(b, dx, y, dz, w, h, d, c) {
      b(
        x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        y,
        z + dz * Math.cos(yaw) - dx * Math.sin(yaw),
        w,
        h,
        d,
        c,
        yaw,
      )
    }
    part(B, 0, 1.7, 0, 10.6, 2.6, 2.6, 0xd8e1ef)
    part(B, 0, 0.95, 0, 10.7, 0.92, 2.67, 0x1c57aa)
    part(B, 0, 3.08, 0, 7.8, 0.23, 2, 0x8793aa)
    for (let s of [-1, 1]) {
      part(B, 5.3 * s, 2.18, 0, 0.08, 1.26, 2.45, 0x101f36)
      for (let i = -4.5; i < 5; i += 1.3) part(B, i, 2.23, 1.31 * s, 1.16, 1.08, 0.06, 0x172940)
      for (let i of [-3.45, 3.45]) part(B, i, 0.52, s * 1.26, 1.1, 1.05, 0.31, 0x121825)
      part(L, 3.23, 3.3, s * 0.52, 0.55, 0.25, 0.95, s === 1 ? 0xff4853 : 0x48bcff)
    }
    G(x + 3.23 * Math.cos(yaw), 3.55, z - 3.23 * Math.sin(yaw), 7, 7, 1, 0x275eef, 0, -1)
  }
  for (let x of [-36, 36, 0])
    for (let s of [-1, 1]) bus(box, lit, glow, x + s * 7.9, -33 + 0.9 * s, Math.PI / 2)
  const body = batch(cube, matte, 19000),
    heads = batch(ball, matte, 4000),
    light = batch(cube, bright, 7000),
    halo = batch(quad, glowMat, 5000)
  // Towers, rooftop equipment and low walls give each district a distinct silhouette.
  for (let s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      let x = s * (12.9 + i * 2)
      box(x, 1, -35, 1, 1.9, 2.6, 0x566176)
      lit(x, 1.95, -35, 1.05, 0.08, 2.65, 0xe9b86e)
    }
    for (let i = 0; i < 5; i++) {
      const x = 18 * s + (i - 2) * 2.1
      box(x, 0.6, 9, 1.8, 1.05, 0.74, 0x9b9da2)
      rock(x, 1.23, 9, 1, 0.6, 0.57, 0x436448)
    }
  }
  // Traditional eaves and warm light at the palace entrance.
  for (let x of [-9, -3, 3, 9]) {
    glow(x, 4, -41, 10, 10, 1, 0xb26633, 0, -0.92)
    lit(x, 4, -42, 0.41, 0.5, 0.4, 0xffd484)
  }
  for (let s of [-1, 1])
    for (let x = 13; x < 49; x += 3) {
      box(s * x, 4, -46, 1.6, 0.5, 2.4, 0x414659)
    }
  const colors = [
    0xd6553e, 0x202539, 0xf8e8c4, 0x556897, 0x453c57, 0xbf7537, 0x31465b, 0xba4748, 0x586875,
  ]
  const people = Array.from({ length: 3 }, () =>
    Array.from({ length: 520 }, (_, i) => ({
      x: ((i % 20) - 9.5) * 0.91 + rand() * 0.52,
      z: Math.floor(i / 20) * 1.24 + rand() * 0.6,
      h: 0.78 + rand() * 0.29,
      c: pick(colors),
      p: rand() * 6,
    })),
  )
  function paint(g, t, selected) {
    body.reset()
    heads.reset()
    light.reset()
    halo.reset()
    for (let [i, f] of g.fronts.entries()) {
      const x = xs[i]
      for (let j = 0; j < 20; j++)
        light(x + j - 9.5, 0.105, 0, 0.64, 0.042, 0.15, f.z < 0 ? 0xff784a : 0x6eead1)
      for (let [j, p] of people[i].entries()) {
        const X = x + p.x + Math.sin(t + p.p) * 0.15,
          Z =
            f.z +
            1.25 +
            p.z +
            Math.min(1, p.z / 8) * (1.3 * Math.sin(p.x * 0.66 + i * 3) + 0.75 * Math.cos(p.x * 1.36)) +
            Math.sin(t * 2 + p.p) * 0.24 +
            Math.sin(X * 0.9 + t * 0.6) * 0.44,
          h = p.h
        body(X, 0.25, Z, 0.43, 0.58, 0.31, 0x192134)
        body(X, 0.87 * h, Z - 0.14, 0.78, 0.35 * h, 0.26, p.c)
        body(X, 0.88 * h, Z, 0.59, 0.92 * h, 0.43, p.c, p.p * 0.07)
        heads(X, 1.54 * h, Z, 0.28, 0.29, 0.28, 0xdca17b)
        heads(X, 1.65 * h, Z, 0.305, 0.23, 0.31, j % 7 ? 0x26212a : 0xbc4c30)
        if (j % 3 !== 1) {
          light(X + 0.29, 1.52 * h, Z - 0.31, 0.105, 0.24, 0.1, 0xffec98)
          halo(X + 0.29, 1.62 * h, Z - 0.32, 1.66, 1.66, 1, 0xff902e, 0, -1)
        }
        if (j % 43 === 7) {
          body(X, 2, Z, 0.055, 4, 0.055, 0xcccccc)
          body(
            X + 0.87,
            3.55,
            Z,
            1.75,
            1.04,
            0.06,
            j % 2 ? 0xe45432 : 0xf8ded0,
            Math.sin(t + p.p) * 0.24,
          )
        }
      }
    }
    if (g.bus >= 0) bus(body, light, halo, xs[g.bus], g.fronts[g.bus].z - 1, 0.03)
    for (let [i, u] of g.units.entries()) {
      if (u.moving) {
        const target = u.lane < 0 ? 0 : xs[u.lane],
          z = u.lane < 0 ? -24 : g.fronts[u.lane].z - 2
        function trail(x1, z1, x2, z2) {
          const d = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.3)
          for (let k = 0; k < d; k++)
            light(x1 + ((x2 - x1) * k) / d, 0.33, z1 + ((z2 - z1) * k) / d, 0.39, 0.08, 0.39, 0x82ffed)
        }
        if (Math.abs(u.x - target) > 1) {
          trail(u.x, u.z, u.x, -18)
          trail(u.x, -18, target, -18)
          trail(target, -18, target, z)
        } else trail(u.x, u.z, target, z)
      }
      const accent = selected === i ? 0x68ffdc : 0x69bfff
      const spacing = u.lane === -1 || u.moving ? 0.65 : 1.04
      for (let j = 0; j < 54; j++) {
        const drift = (1 - u.org / 100) * 0.7
        const x = u.x + ((j % 18) - 8.5) * spacing + Math.sin(j * 15) * drift * 0.4
        const z =
          u.z -
          Math.floor(j / 18) * 0.87 +
          Math.sin(j * 2) * drift +
          (g.bus === u.lane && u.lane >= 0 ? -1.6 : 0)
        const bob = u.moving ? Math.sin(t * 15 + j) * 0.11 : 0.02 * Math.cos(t * 3 + j)
        body(x, 0.33, z, 0.43, 0.65, 0.34, 0x161a29)
        body(x, 0.92 + bob, z, 0.72, 0.34, 0.44, 0x223457)
        body(x, 1 + bob, z, 0.61, 0.77, 0.42, 0x203568)
        heads(x, 1.55 + bob, z, 0.36, 0.36, 0.36, 0x172f5e)
        light(x, 1.61 + bob, z + 0.25, 0.52, 0.1, 0.1, accent)
        body(x, 1 + bob, z + 0.36, 0.67, 1.18, 0.09, 0x445c7d, 0, u.e > 18 ? 0.27 : 0)
        light(x, 1.33 + bob, z + 0.42, 0.57, 0.14, 0.05, accent)
        body(x, 0.88 + bob, z + 0.42, 0.59, 0.52, 0.06, 0x30445e)
      }
      for (let s of [-1, 1]) light(u.x, 0.25, u.z - 1 + s * 1.66, 18 * spacing + 0.8, 0.05, 0.1, accent)
      if (u.q > 24) halo(u.x, 2, u.z, 26, 10, 1, 0x318bea, 0, -1.5)
    }
    body.flush()
    heads.flush()
    light.flush()
    halo.flush()
    renderer.render(scene, cam)
    dirty = false
  }
  let zoom = 1,
    cx = 0,
    cz = -4,
    scale,
    angle
  function camera() {
    dirty = true
    scale = Math.min(innerWidth / 121, innerHeight / 88) * zoom
    angle = 0.77 - (0.23 * (zoom - 1)) / 3
    cam.left = -innerWidth / scale / 2
    cam.right = -cam.left
    cam.top = innerHeight / scale / 2
    cam.bottom = -cam.top
    cam.position.set(cx, 150 * Math.sin(angle), cz + 150 * Math.cos(angle))
    cam.lookAt(cx, 0, cz)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    renderer.setSize(innerWidth, innerHeight)
    camera()
  }
  resize()
  window.addEventListener('resize', resize)
  const project = (x, z, h = 0) => [
    innerWidth / 2 + (x - cx) * scale,
    innerHeight / 2 + ((z - cz) * Math.sin(angle) - h * Math.cos(angle)) * scale,
  ]
  const ground = (x, y) => [
    cx + (x - innerWidth / 2) / scale,
    cz + (y - innerHeight / 2) / scale / Math.sin(angle),
  ]
  function focus(x, z, k = zoom) {
    zoom = clamp(k, 1, 4)
    cx = clamp(x, -48, 48)
    cz = clamp(z, -34, 36)
    if (zoom === 1) {
      cx = 0
      cz = -4
    }
    camera()
  }
  function wheel(x, y, dy) {
    let [X, Z] = ground(x, y)
    focus(cx, cz, zoom * Math.exp(-dy * 0.0016))
    let [a, b] = ground(x, y)
    focus(cx + X - a, cz + Z - b)
  }
  function pan(x, y) {
    focus(cx - x / scale, cz - y / scale / Math.sin(angle))
  }
  return {
    get dirty() {
      return dirty
    },
    paint,
    project,
    ground,
    focus,
    wheel,
    pan,
    get zoom() {
      return zoom
    },
  }
}
