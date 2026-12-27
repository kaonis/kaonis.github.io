// Every project has its own blocks. They peel off the project above it and are in place when you arrive.
// Built into app/blocks.js with `npm run blocks`.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import greece from './greece.json'
import { glass as makeGlass } from './glass.ts'
import { programs, roomLight } from './ready.ts'

const PAINT = ['#c21f12', '#ee2f1b', '#ff6a00', '#ff9d0a', '#ffc21a', '#fff0cc']
type Place = { p: THREE.Vector3; q: THREE.Quaternion; s: number; c: string }
type Shape = { pin?: number; places: Place[]; turn: (t: number, scroll: number, q: THREE.Quaternion) => void; at: [number, number] }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const none = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
const euler = (x: number, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))
const settle = (t: number) => 1 - Math.exp(-t * 0.8) // quick at first, then at rest

/** Measures are parts of the width of the place on the page. */
const make: Record<string, () => Shape> = {
  // Each cell of land is a block. The more public chargers it has, the taller its stack.
  goev() {
    const s = 0.0192, places: Place[] = []
    for (const [c, r, h] of greece as number[][]) for (let k = 0; k < Math.max(1, h); k++)
      places.push({ p: V((c - 17.5) * s, (18 - r) * s, k * s), q: none, s: s * 0.93, c: h === 0 ? 'land' : ['#35d0a0', '#ffc21a', '#ff7a00', '#ee2f1b'][k < 1 ? 0 : k < 3 ? 1 : k < 5 ? 2 : 3] })
    return { places, at: [0.57, 0.46], turn: (t, sc, q) => q.copy(euler(-0.82)).multiply(euler(0, 0, 0.75 * (1 - settle(t)) + sc * 0.35)) }
  },
  genesis() {
    const n = 820, r = 0.235, places: Place[] = []
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, w = Math.sqrt(1 - y * y), d = V(w * Math.cos(a), y, w * Math.sin(a))
      const land = Math.sin(d.x * 3.1 + 1) + Math.sin(d.y * 4.2 - d.z * 2.3) + Math.sin(d.z * 4.7 + d.x * 2.2) + 0.5 * Math.sin(d.x * 9 + d.y * 7)
      const high = land > 1.45
      places.push({ p: d.clone().multiplyScalar(r * (high ? 1.075 : land > 0.45 ? 1.035 : 1)), q: new THREE.Quaternion().setFromUnitVectors(Z, d), s: r * 0.112, c: Math.abs(y) > 0.9 ? '#fff7e6' : high ? '#ffc21a' : land > 0.45 ? '#35d0a0' : '#3f63ea' })
    }
    return { places, at: [0.38, 0.47], turn: (t, sc, q) => q.copy(euler(0.35, 0, -0.3)).multiply(euler(0, 2.6 * settle(t) + sc * 2.2)) }
  },
  // Three slices of a head: skull, brain, and the hollow in the middle.
  mip() {
    const s = 0.0212, places: Place[] = []
    ;[[-0.155, 0.93], [0, 1], [0.155, 0.84]].forEach(([y, f]) => {
      const a = 0.178 * f, b = 0.215 * f
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
        const x = i * s, z = j * s, e = Math.hypot(x / a, z / b)
        if (e > 1) continue
        const skull = e > 0.86, hollow = (i === 0 && Math.abs(j) > 3) || (Math.abs(i) === 1 && Math.abs(j) < 3) || (e > 0.76 && !skull)
        if (!hollow) places.push({ p: V(x, y, z), q: none, s: s * 0.93, c: skull ? 'bone' : (i + j * 3) % 5 ? '#ff7fae' : '#f45f93' })
      }
    })
    return { places, at: [0.38, 0.47], turn: (t, sc, q) => q.copy(euler(0.62)).multiply(euler(0, 0.5 + 1.6 * (1 - settle(t)) + sc * 0.9)) }
  },
  rigged() {
    const places: Place[] = [], n = 560, r = 0.135, low = -0.42
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, w = Math.sqrt(1 - y * y), d = V(w * Math.cos(a), y, w * Math.sin(a))
      places.push({ p: d.clone().multiplyScalar(r).add(V(0, low, 0)), q: new THREE.Quaternion().setFromUnitVectors(Z, d), s: r * 0.136, c: 'iron' })
    }
    for (let i = 0; i < 24; i++) places.push({ p: V(0, low + r + 0.012 + i * 0.0185, 0), q: euler(0, i % 2 ? 0.78 : 0), s: i % 2 ? 0.012 : 0.018, c: 'iron' })
    // It hangs from the last link of the chain.
    return { places, pin: low + r + 0.012 + 23 * 0.0185, at: [0.4, -0.03], turn: (t, sc, q) => q.copy(euler(0, 0, 0.45 * Math.exp(-t * 0.32) * Math.cos(t * 2.3) + sc * 0.18)) }
  },
  // Coffee, still. It stands still too.
  mug() {
    const places: Place[] = [], s = 0.047, r = 0.2, put = (x: number, y: number, z: number, a: number, c: string, k = 1) => places.push({ p: V(x, y, z), q: euler(0, a), s: s * 0.94 * k, c })
    const round = (r: number, y: number, c: string, n = Math.round((2 * Math.PI * r) / s)) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; put(Math.cos(a) * r, y, Math.sin(a) * r, -a, c) } }
    for (let i = 0; i < 11; i++) round(r, -0.25 + i * s, i === 3 || i === 4 ? '#ee2f1b' : 'cup')
    for (const q of [0.03, 0.078, 0.126, 0.166]) round(q, 0.17, 'coffee')
    for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; for (const z of [-0.5, 0.5]) places.push({ p: V(r + 0.01 + Math.cos(a) * 0.16, -0.02 + Math.sin(a) * 0.155, z * s), q: euler(0, 0, a), s: s * 0.94, c: 'cup' }) }
    return { places, at: [0.42, 0.55], turn: (t, sc, q) => q.copy(euler(0.5)).multiply(euler(0, -0.2 + 1.1 * (1 - settle(t)))) }
  },
}

/** What a poke did to a block: how far it is from home, and for how long it still flies freely. */
type Hit = { off: THREE.Vector3; vel: THREE.Vector3; angle: number; turn: number; loose: number }
type Block = { flying?: boolean; hit?: Hit; at: THREE.Vector3; place: Place; late: number; second: boolean; up: number; spin: THREE.Vector3; turns: number; x: number; heap: { x: number; y: number; z: number; q: THREE.Quaternion; late: number } }
type Piece = { tip: number; swing: number; rang: number; hits: Set<Block>; el: HTMLElement; name: string; shape: Shape; blocks: Block[]; mesh: THREE.InstancedMesh; pools: THREE.InstancedMesh; most: number; rest: number; above: [boolean, boolean]; fallen: number; size: number; at: [number, number]; deep: number; age: number; Q: THREE.Quaternion; b: { x: number; y: number; w: number; h: number; top: number } }
const clamp = (x: number) => Math.min(1, Math.max(0, x)), smooth = (u: number) => u * u * (3 - 2 * u)
/** The part of its way that each block needs for itself. The others wait for their turn. */
const OWN = 0.5

/** `onland`: so many blocks just took their place, in a shape that is `part` (0 to 1) done. */
export function start(o: { slots: { el: HTMLElement; name: string }[]; canvas: HTMLCanvasElement; onland?: (count: number, part: number, hard: number) => void }) {
  const { canvas } = o
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 100, 9000)
  const sun = new THREE.DirectionalLight(), sky = new THREE.HemisphereLight('#ffffff', '#8f97c8')
  sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1; sun.shadow.radius = 4
  const shade = new THREE.ShadowMaterial(), wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shade); wall.receiveShadow = true
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.62 }), glass = makeGlass()
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.09), flat = new THREE.PlaneGeometry(2, 2)
  /** Coloured light that falls through the glass onto the page. The wider it spreads, the weaker it gets. */
  const light = { back: { value: 0 }, lean: { value: new THREE.Vector2() } }
  const pool = new THREE.ShaderMaterial({
    uniforms: light, transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform float back; uniform vec2 lean; varying vec3 vC; varying vec2 vAt;
      void main() { vec3 at = instanceMatrix[3].xyz; float s = length(instanceMatrix[0].xyz), h = max(0.0, at.z - back); vAt = position.xy; float wide = s * 1.3 + h * 0.09; vC = instanceColor * (s * s) / (wide * wide);
        gl_Position = projectionMatrix * viewMatrix * vec4(at.xy + lean * h + position.xy * wide, back + 0.5, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying vec2 vAt; void main() { float d = 1.0 - smoothstep(0.0, 1.0, length(vAt)); gl_FragColor = vec4(vC * 0.27 * d, 1.0); }`,
  })
  scene.add(sun, sun.target, sky, wall)

  const pieces: Piece[] = o.slots.map(({ el, name }) => {
    const shape = make[name](), n = shape.places.length
    const blocks = shape.places.map((place): Block => {
      const g = (Math.random() + Math.random() + Math.random()) / 1.5 - 1
      return { at: V(0, 0, 1e6), place, second: Math.random() > 0.68, late: Math.random() * (1 - OWN), up: 40 + Math.random() * 170, turns: Math.PI * 2 * (1 + Math.floor(Math.random() * 2)), x: Math.random(),
        spin: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        heap: { x: g * 0.52, y: Math.random() ** 1.4 * Math.exp(-g * g * 5) * 0.15, z: (Math.random() - 0.5) * 0.12, q: euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), late: Math.random() } }
    })
    const mesh = new THREE.InstancedMesh(cube, wood, n), pools = new THREE.InstancedMesh(flat, pool, n)
    mesh.setColorAt(0, new THREE.Color()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = pools.frustumCulled = false
    pools.instanceMatrix = mesh.instanceMatrix; pools.instanceColor = mesh.instanceColor; pools.renderOrder = 2
    scene.add(mesh, pools)
    return { tip: 0, swing: 0, rang: 0, hits: new Set(), el, name, shape, blocks, mesh, pools, most: 0, rest: 0, above: [false, false], fallen: 0, size: 1, at: [0, 0], deep: 0, age: 0, Q: new THREE.Quaternion(), b: { x: 0, y: 0, w: 0, h: 0, top: 0 } }
  })

  let W = 0, H = 0, more = 0, back = 0, wreck = false, dark = false, running = false, last = 0, names: Record<string, string> = {}
  function dress() {
    dark = document.documentElement.classList.contains('dark')
    names = { land: dark ? '#5468c4' : '#c3cdf2', bone: dark ? '#fff0cc' : '#f3dfb4', iron: dark ? '#8f9cc9' : '#474d5c', cup: dark ? '#fff0cc' : '#fff3dc', coffee: dark ? '#8a4a22' : '#5a2f17' }
    sun.color.set(dark ? '#cfdcff' : '#fff4e2'); sun.intensity = dark ? 1.1 : 2.5; sky.intensity = dark ? 0.5 : 1.55
    scene.environmentIntensity = dark ? 0.35 : 0; shade.opacity = dark ? 0.3 : 0.17
    for (const p of pieces) { p.mesh.material = dark ? glass : wood; p.pools.visible = dark }
  }
  function size() {
    W = document.documentElement.clientWidth; H = innerHeight; more = Math.round(H * 0.12)
    const tall = H + 2 * more, away = H / 2 / Math.tan((24 * Math.PI) / 360)
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(W, tall, false); canvas.style.width = W + 'px'; canvas.style.height = tall + 'px'
    cam.fov = (Math.atan(tall / 2 / away) * 360) / Math.PI; cam.aspect = W / tall; cam.position.set(0, 0, away); cam.near = away * 0.3; cam.far = away * 2.2; cam.updateProjectionMatrix()
    eye = away; shineFrom()
    const half = Math.max(W, tall) * 0.72
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: away * 2.4 }); sun.shadow.camera.updateProjectionMatrix()
    wall.scale.set(W * 1.6, tall * 1.6, 1)
    // How big a shape is and where it stands is up to the stylesheet. The page itself is as far behind all of them.
    back = 0
    for (const p of pieces) {
      const c = getComputedStyle(p.el), get = (n: string, or: number) => parseFloat(c.getPropertyValue(n)) || or
      p.size = get('--size', 1); p.at = [get('--x', p.shape.at[0]), get('--y', p.shape.at[1])]
      p.deep = p.el.clientWidth * p.size * 0.22; back = Math.max(back, p.deep)
    }
    for (const p of pieces) p.deep = back - p.deep
  }

  /** The lamp hangs in front of the page, and moves to where the mouse is. */
  let eye = 1, held = { x: 0, y: 0, on: 0 }
  function shineFrom() {
    const far = eye * 0.75, mid = pieces.reduce((s, p) => s + p.el.getBoundingClientRect().left + p.el.clientWidth * p.at[0], 0) / pieces.length - W / 2
    let x = -W * 0.28, y = H * 0.55
    x += (held.x - W / 2 - mid - x) * held.on; y += (H / 2 - held.y - y) * held.on
    const k = Math.min(1, (far * 0.6) / Math.hypot(x, y)); x *= k; y *= k
    sun.position.set(x, y, far); light.lean.value.set(-x / far, -y / far)
  }

  /** The mouse is a small ball nobody sees. Only a moving one hits: a mouse at rest must not keep a shape from coming back together. */
  const path = { x: 0, y: 0, t: 0, fresh: false, todo: [] as { x0: number; y0: number; x1: number; y1: number; speed: number; wide: number }[] }
  function poke(p: Piece) {
    if (!p.mesh.visible) return
    const { x, y, w, h } = p.b, round = p.name === 'genesis' || p.name === 'rigged' || p.name === 'mug'
    if (p.name === 'rigged' && !p.fallen) return push(p)
    for (const m of path.todo) {
      const R = Math.min(46, Math.max(24, w * p.size * 0.085)) * m.wide
      if (Math.max(m.x0, m.x1) < x - 80 || Math.min(m.x0, m.x1) > x + w + 80 || Math.min(m.y0, m.y1) > y + 80 || Math.max(m.y0, m.y1) < y - h - 80) continue
      const mx = m.x1 - m.x0, my = m.y1 - m.y0, long = mx * mx + my * my, fast = Math.min(m.speed, 2600), go = long ? fast / Math.sqrt(long) : 0
      let n = 0, high = 0
      for (const k of p.blocks) {
        if ((k.second ? p.rest : p.most) - k.late < OWN || (k.hit && k.hit.loose > 0)) continue
        if (round && k.at.z + p.deep < -0.03 * w * p.size) continue // the far side is out of reach
        const f = eye / (eye - k.at.z), sx = k.at.x * f, sy = k.at.y * f
        const on = long ? clamp(((sx - m.x0) * mx + (sy - m.y0) * my) / long) : 0
        const dx = sx - m.x0 - mx * on, dy = sy - m.y0 - my * on, d = Math.hypot(dx, dy) || 1
        if (d > R) continue
        const out = (80 + fast * 0.2) * (0.6 + Math.random() * 0.7), along = go * (0.07 + Math.random() * 0.17)
        k.hit ??= { off: V(0, 0, 0), vel: V(0, 0, 0), angle: 0, turn: 0, loose: 0 }
        k.hit.vel.set((dx / d) * out + mx * along, (dy / d) * out + my * along + 90, 90 + Math.random() * 240 + fast * 0.07)
        k.hit.turn = (Math.random() - 0.5) * (14 + fast / 90); k.hit.loose = 0.28 + Math.random() * 0.35 + fast / 12000
        p.hits.add(k); n++; high += clamp((sy - (y - h)) / h)
      }
      if (n) o.onland?.(n, high / n, 40 + fast * 0.12)
    }
  }
  /** Everything else falls apart. The wrecking ball is heavier than a mouse, so it only swings. */
  function push(p: Piece) {
    const { x, y, w, h } = p.b, pin = p.shape.pin ?? 0, long = (0.42 + pin) * w * p.size, c = V(0, -long, 0).applyQuaternion(p.Q)
    c.x += x + w * p.at[0]; c.y += y - h * p.at[1] + pin * w * p.size; c.z -= p.deep
    const f = eye / (eye - c.z), R = (0.15 * w * p.size + 8) * f
    for (const m of path.todo) {
      const mx = m.x1 - m.x0, my = m.y1 - m.y0, l2 = mx * mx + my * my, on = l2 ? clamp(((c.x * f - m.x0) * mx + (c.y * f - m.y0) * my) / l2) : 0
      const dx = c.x * f - m.x0 - mx * on, dy = c.y * f - m.y0 - my * on
      if (dx * dx + dy * dy > R * R) continue
      // A mouse takes the ball along. A finger pushes it away from where it lands.
      const want = Math.max(-2.3, Math.min(2.3, l2 ? ((mx / Math.sqrt(l2)) * m.speed) / long : Math.sign(dx || 1) * 1.8))
      if (Math.abs(want) > 0.25 && (want > 0 ? want > p.swing : want < p.swing)) {
        if (last - p.rang > 350 && Math.abs(want - p.swing) > 0.8) { p.rang = last; o.onland?.(3, 0, 60 + Math.abs(want) * 90) }
        p.swing += (want - p.swing) * 0.4
      }
    }
  }
  /** Hit blocks fly for a moment, then a spring brings them home. */
  function heal(p: Piece, dt: number) {
    let home = 0, high = 0
    for (const k of p.hits) {
      const b = k.hit!
      if (b.loose > 0) {
        b.loose -= dt; b.vel.y -= 800 * dt; b.off.addScaledVector(b.vel, dt); b.angle += b.turn * dt
        if (b.loose <= 0) b.angle -= Math.round(b.angle / (2 * Math.PI)) * 2 * Math.PI
        continue
      }
      b.vel.addScaledVector(b.off, -260 * dt).multiplyScalar(Math.exp(-25 * dt)); b.off.addScaledVector(b.vel, dt); b.angle *= Math.exp(-11 * dt)
      if (b.off.lengthSq() < 2 && Math.abs(b.angle) < 0.03) { p.hits.delete(k); k.hit = undefined; home++; high += clamp((k.at.y - p.b.y + p.b.h) / p.b.h) }
    }
    if (home) o.onland?.(home, high / home, 60)
  }

  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Quaternion(), a = V(0, 0, 0), z = V(0, 0, 0), S3 = V(1, 1, 1), m = new THREE.Matrix4(), c1 = new THREE.Color(), c2 = new THREE.Color()
  const paint = (k: string) => names[k] ?? k
  /** Where a block belongs right now: in its shape, in the heap, or falling from one to the other. */
  function home(p: Piece, k: Block, at: THREE.Vector3, q: THREE.Quaternion) {
    const { x, y, w, h } = p.b, { place, heap } = k
    const pin = p.shape.pin ?? 0; at.copy(place.p); at.y -= pin; at.applyQuaternion(p.Q); at.y += pin; at.multiplyScalar(w * p.size); at.x += x + w * p.at[0]; at.y += y - h * p.at[1]
    at.z -= p.deep
    q.copy(p.Q).multiply(place.q)
    const f = clamp(p.fallen * 1.5 - heap.late * 0.5)
    if (f > 0) { const g = f * f; const W2 = w * Math.min(1, p.size * 1.15); at.x += (x + w * (p.name === 'mug' ? 0.5 : 0.62) + heap.x * W2 - at.x) * f; at.y += (y - h + W2 * 0.02 + heap.y * W2 - at.y) * g; at.z += (heap.z * W2 - p.deep - at.z) * f; q.slerp(heap.q, f) }
  }
  function draw(p: Piece, i: number) {
    const from = pieces[i - 1]
    let landed = 0
    p.blocks.forEach((k, n) => {
      const u = clamp(((k.second ? p.rest : p.most) - k.late) / OWN), v = smooth(u)
      home(p, k, z, q2)
      let s = k.place.s * p.b.w * p.size
      c2.set(paint(k.place.c))
      if (u >= 1 && k.flying) { k.flying = false; landed++ }
      if (u <= 0) s = 0.0001
      else if (u < 1) {
        k.flying = true
        // It comes out of the shape above. If that one can't be seen, it comes up from below the screen, so it never falls through text.
        let s0 = s
        if (from && p.above[+k.second]) { const o = from.blocks[(n * 7) % from.blocks.length]; home(from, o, a, q1); s0 = o.place.s * from.b.w * from.size; c1.set(paint(o.place.c)); }
        else { a.set(p.b.x + p.b.w * (0.1 + 0.8 * k.x), -H / 2 - 30 - k.up, 0); q1.copy(k.heap.q); c1.set(PAINT[n % 6]) }
        z.lerpVectors(a, z, v); z.z += Math.sin(Math.PI * u) * k.up; q2.slerpQuaternions(q1, q2, v).multiply(e.setFromAxisAngle(k.spin, k.turns * (1 - v)))
        s = s0 + (s - s0) * v; c2.lerpColors(c1, c2, v)
      }
      if (k.hit) { z.add(k.hit.off); q2.premultiply(e.setFromAxisAngle(k.spin, k.hit.angle)) }
      k.at.copy(z)
      p.mesh.setMatrixAt(n, m.compose(z, q2, S3.setScalar(s))); p.mesh.setColorAt(n, c2)
    })
    if (landed) o.onland?.(landed, (p.most + p.rest) / 2, 110)
    p.mesh.instanceMatrix.needsUpdate = true; p.mesh.instanceColor!.needsUpdate = true
  }
  /** The scroll position decides how far a project must be. Time only makes it go on by itself, so nothing hangs in the air. */
  function step(p: Piece, dt: number, up?: Piece) {
    const box = p.el.getBoundingClientRect(), { top, height: h } = box, was = p.most + p.rest + p.fallen
    p.b = { x: box.left - W / 2, y: H / 2 - top, w: box.width, h, top }
    const m0 = p.most, r0 = p.rest, above = !!up && up.b.top + up.b.h * 0.6 > 64
    p.most = clamp(Math.max(p.most + (top < H + h * 0.05 ? dt / 0.9 : 0), (H + h * 0.35 - top) / (h * 0.85)))
    p.rest = clamp(Math.max(p.rest + (top < H - h * 0.5 ? dt / 1.3 : 0), (H - h * 0.5 - top) / (h * 0.9)))
    if (!m0 && p.most) p.above[0] = above
    if (!r0 && p.rest) p.above[1] = above
    p.fallen = clamp(p.fallen + (wreck ? dt : -dt) / 0.9)
    const near = top < H + more * 2 && top + h > -more * 2, going = p.most + p.rest + p.fallen !== was
    if (near && p.rest > 0) p.age += dt
    if (p.tip || p.swing) {
      p.swing += (-5.4 * Math.sin(p.tip) - 0.8 * p.swing) * dt; p.tip += p.swing * dt
      if (Math.abs(p.tip) < 0.006 && Math.abs(p.swing) < 0.02) p.tip = p.swing = 0
    }
    p.shape.turn(p.age, wreck ? 0 : Math.max(-1, Math.min(1, (top + h / 2 - H / 2) / H)), p.Q)
    if (p.tip) p.Q.premultiply(e.setFromAxisAngle(Z, p.tip))
    p.mesh.visible = p.most > 0 && (near || (going && top > 0)); p.pools.visible = dark && p.mesh.visible
    if (!p.mesh.visible && p.hits.size) { for (const k of p.hits) k.hit = undefined; p.hits.clear() }
    return p.mesh.visible && (going || p.hits.size > 0 || p.tip !== 0 || p.swing !== 0 || (near && p.rest > 0 && p.age < 7))
  }
  function loop(t: number) {
    const dt = last ? Math.min(0.05, Math.max(0, (t - last) / 1000)) : 1 / 60; last = t // a first step of 0 would look like nothing moves
    let go = false
    pieces.forEach((p, i) => (go = step(p, dt, pieces[i - 1]) || go))
    const seen = pieces.filter((p) => p.mesh.visible)
    for (const p of seen) { if (path.todo.length) { poke(p); if (p.swing) go = true } if (p.hits.size) { heal(p, dt); go = true } }
    path.todo.length = 0
    if (seen.length) {
      seen.forEach((p) => draw(p, pieces.indexOf(p)))
      wall.position.z = light.back.value = -back
      canvas.style.transform = `translateY(${scrollY - more}px)` // part of the page, so it can't lag behind it while you scroll
      r.render(scene, cam); blank = false
    } else if (!blank) { r.clear(); blank = true }
    if (go) requestAnimationFrame(loop); else { running = false; last = 0 }
  }
  let blank = true, ready = false
  function wake() { if (ready && !running) { running = true; requestAnimationFrame(loop) } }
  size(); dress()
  addEventListener('resize', () => { size(); wake() }); addEventListener('scroll', wake, { passive: true })
  const reach = (x: number, y: number) => pieces.some((p) => { const b = p.mesh.visible && p.el.getBoundingClientRect(); return b && x > b.left - 80 && x < b.right + 80 && y > b.top - 80 && y < b.bottom + 80 })
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    const x = e.clientX - W / 2, y = H / 2 - e.clientY, gone = Math.max(6, Math.min(40, e.timeStamp - path.t)), far = Math.hypot(x - path.x, y - path.y), speed = (far / gone) * 1000
    if (path.fresh && speed > 60 && far < 500 && reach(e.clientX, e.clientY)) { path.todo.push({ x0: path.x, y0: path.y, x1: x, y1: y, speed, wide: 1 }); wake() }
    path.x = x; path.y = y; path.t = e.timeStamp; path.fresh = true
  }, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => (path.fresh = false))
  // A finger has no hover, so its touch is the poke. Scrolling and links go on as usual.
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !reach(e.clientX, e.clientY)) return
    const x = e.clientX - W / 2, y = H / 2 - e.clientY
    path.todo.push({ x0: x, y0: y, x1: x, y1: y, speed: 900, wide: 1.1 }); wake()
  }, { passive: true })
  for (const p of pieces) { p.mesh.visible = false; p.pools.visible = false }
  // Nothing moves before the graphics card has all its programs, or the whole page would stop and wait for them.
  const samples = new THREE.Group()
  for (const x of [wood, glass]) { const one = new THREE.InstancedMesh(cube, x, 1); one.setColorAt(0, c1); one.receiveShadow = true; samples.add(one) }
  void (async () => {
    scene.environment = await roomLight(r)
    await programs(r, scene, cam, cube, samples)
  })().catch(() => {}).then(() => { ready = true; wake() }) // without them it only stutters once
  return {
    wreck(on: boolean) { wreck = on; dress(); wake() },
    repaint() { dress(); wake() },
    /** Where the lamp is held on the screen. `on` goes from 0 (its usual place) to 1 (at the mouse). */
    lamp(x: number, y: number, on: number) { held = { x, y, on }; shineFrom(); if (pieces.some((p) => p.mesh.visible)) wake() },
    get state() { return { poked: pieces.map((p) => p.hits.size), tip: pieces[3]?.tip, lean: light.lean.value.toArray(), wreck, running, pieces: pieces.map((p) => [p.name, +p.most.toFixed(2), +p.rest.toFixed(2), +p.fallen.toFixed(2), p.mesh.visible]) } },
  }
}
