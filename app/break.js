// You can break the page, and it puts itself back together.
import { $, $$, calm, now, root } from './dom.js'
import { glowFor, look } from './look.js'
import { sound } from './sound.js'
import { table } from './table.js'

const words = $$('[data-no]').map((el) => ({ el, yes: el.textContent, no: el.dataset.no }))
/** Whoever wants to know: `start()`, `wreck(broken)` for the projects' blocks, `end(broken)`. */
export const on = { start() {}, wreck() {}, end() {} }

/* ---------- Text as things that can fall ---------- */
const canHide = !!(globalThis.CSS?.highlights && globalThis.Highlight)
const gone = canHide ? new Highlight() : null
if (canHide) CSS.highlights.set('gone', gone)

const NOT = '.bar,.term,.press,.unseen,.win,script,style'
function inSight() {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: ({ data, parentElement: p }) => (data.trim() && !p.closest(NOT) && (p.checkVisibility?.() ?? true) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  })
  const found = [], r = document.createRange()
  while (walk.nextNode()) {
    r.selectNodeContents(walk.currentNode)
    const b = r.getBoundingClientRect()
    if (b.bottom > 64 && b.top < innerHeight && b.width) found.push({ node: walk.currentNode, top: b.top })
  }
  return found
}
/** Hides each text from one letter on. The text itself stays in the page. */
function hideFrom(list) {
  gone.clear()
  for (const { node, from } of list) {
    if (from >= node.length) continue
    const r = new Range()
    r.setStart(node, from)
    r.setEnd(node, node.length)
    gone.add(r)
  }
}
const hideAll = (nodes) => hideFrom(nodes.map(({ node }) => ({ node, from: 0 })))

const air = $('#air'), ink = air.getContext('2d')
function fit() {
  const d = Math.min(2, devicePixelRatio || 1)
  air.width = innerWidth * d
  air.height = innerHeight * d
  ink.setTransform(d, 0, 0, d, 0, 0)
}
const clearAir = () => ink.clearRect(0, 0, innerWidth, innerHeight)

/** Draws in every frame until `draw(seconds since the last one, time)` says false. */
const play = (draw) => new Promise((done, no) => {
  let last = performance.now()
  const frame = (time) => {
    try {
      // After a pause, such as another tab, it goes on where it was.
      const go = draw(Math.min(0.1, Math.max(0, time - last) / 1000))
      last = time
      if (go === false) done()
      else requestAnimationFrame(frame)
    } catch (e) { no(e) }
  }
  requestAnimationFrame(frame)
})

/** Big text comes apart into letters, small text into words. */
function pieces(nodes) {
  const out = [], r = document.createRange()
  for (const { node } of nodes) {
    const s = getComputedStyle(node.parentElement), size = parseFloat(s.fontSize)
    const font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    ink.font = font
    const m = ink.measureText('Hg'), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent
    for (const hit of node.data.matchAll(size >= 22 ? /\S/gu : /\S+/gu)) {
      r.setStart(node, hit.index)
      r.setEnd(node, hit.index + hit[0].length)
      const b = r.getClientRects()[0]
      if (!b || b.bottom < 64 || b.top > innerHeight) continue
      out.push({ t: hit[0], font, color: s.color, x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, base: (up - down) / 2,
        r: Math.max(5, Math.min(size * 0.42, 26)), vx: 0, vy: 0, a: 0, va: 0, free: false })
    }
  }
  return out
}

/** A wrecking ball swings through the window and takes the words with it. Worked out first and kept as a film, so it can also run backwards. */
function filmOf(list) {
  const side = 1, W = innerWidth, H = innerHeight, R = Math.max(46, Math.min(104, W * 0.085)), T = 1.25, dur = 2.7, fps = 60
  const L = Math.max(H * 1.15, W * 0.72), px = W / 2, py = H * 0.56 - L, A = Math.asin(Math.min(0.98, (W / 2 + R * 1.6) / L))
  const at = (t) => { const a = -A * Math.cos((Math.PI * Math.min(t, T)) / T) * side; return { x: px + L * Math.sin(a), y: py + L * Math.cos(a) } }
  let t = 0, frame = 0
  const hits = new Float32Array((dur * fps + 1) * 2) // per frame: how many, and how hard
  const hit = (v) => { hits[frame * 2]++; hits[frame * 2 + 1] = Math.max(hits[frame * 2 + 1], (v / 100) ** 2) }
  const step = (dt) => {
    const b0 = at(t), b = at((t += dt)), bvx = (b.x - b0.x) / dt, bvy = (b.y - b0.y) / dt
    const floor = t < 2.0 ? H - 4 : 1e9
    const cells = new Map()
    for (const p of list) {
      const dx = p.x - b.x, dy = p.y - b.y, near = R + p.r, d = Math.hypot(dx, dy) || 1
      if (t < T && d < near + p.w * 0.25) {
        const push = 0.55 + Math.random() * 0.6
        if (!p.free) hit(1400)
        p.free = true
        p.vx = bvx * push + (dx / d) * 420; p.vy = bvy * push + (dy / d) * 520 - 160
        p.va = (Math.random() - 0.5) * 22
        p.x += (dx / d) * Math.max(0, near - d) * 0.5
      } else if (!p.free && (b.x - p.x) * side > 0) { // the wind of it shakes the rest loose
        p.free = true
        const k = Math.max(0, 1 - Math.abs(dy) / H)
        p.vx = side * (120 + 420 * k * Math.random()); p.vy = -260 * k * Math.random(); p.va = (Math.random() - 0.5) * 9
      }
      if (!p.free) continue
      p.vy += 2500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt
      if (p.y + p.r > floor && p.y < H + 60) { p.y = floor - p.r; if (p.vy > 220) hit(p.vy); if (p.vy > 0) p.vy *= -0.34; p.vx *= 0.93; p.va *= 0.86 }
      if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx) * 0.5 } else if (p.x > W - p.r) { p.x = W - p.r; p.vx = -Math.abs(p.vx) * 0.5 }
      const key = ((p.x / 54) | 0) * 1000 + ((p.y / 54) | 0)
      ;(cells.get(key) || cells.set(key, []).get(key)).push(p)
    }
    for (const [key, here] of cells) for (const o of [0, 1000, 1, 1001, -999]) {
      const there = cells.get(key + o)
      if (!there) continue
      for (let i = 0; i < here.length; i++) for (let j = o ? 0 : i + 1; j < there.length; j++) {
        const p = here[i], q = there[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, over = p.r + q.r - d
        if (over <= 0) continue
        const nx = dx / d, ny = dy / d, m = over * 0.5
        p.x -= nx * m; p.y -= ny * m; q.x += nx * m; q.y += ny * m
        const v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
        if (v < 0) { p.vx += nx * v * 0.6; p.vy += ny * v * 0.6; q.vx -= nx * v * 0.6; q.vy -= ny * v * 0.6 }
      }
    }
  }
  const frames = []
  for (let f = 0; f <= dur * fps; f++) {
    const spots = new Float32Array(list.length * 3)
    list.forEach((p, i) => { spots[i * 3] = p.x; spots[i * 3 + 1] = p.y; spots[i * 3 + 2] = p.a })
    frames.push(spots)
    frame = f
    step(1 / 120)
    step(1 / 120)
  }
  return { list, frames, hits, at, W, H, R, T, dur, fps, px, py }
}

const flood = $('#flood')
/** `moment(t)` is called on the way, with the time in the film. */
function show(film, back, moment) {
  const { list, frames, hits, at, W, H, R, T, dur, fps, px, py } = film
  const reach = Math.hypot(W, H), box = table.el.getBoundingClientRect(), cx = W / 2, cy = H * 0.56, inked = look.ink
  flood.style.background = `rgb(${look.paper})`
  const draw = (t) => {
    const since = t - T * 0.5, far = since > 0 ? reach * Math.min(1, (since / 0.62) ** 1.6) : 0
    flood.style.visibility = far ? 'visible' : 'hidden'
    flood.style.clipPath = `circle(${far}px at ${cx}px ${cy}px)`
    if (box.bottom > 0) look.paint(cx - box.left, cy - box.top, far || 0.01)
    root.classList.toggle('turning', far > W * 0.42)
    clearAir()
    ink.textAlign = 'center'
    ink.textBaseline = 'alphabetic'
    const g = Math.min(frames.length - 1, t * fps), f = Math.min(frames.length - 2, g | 0), k = g - f, a = frames[f], b = frames[f + 1]
    list.forEach((p, i) => {
      const n = i * 3, x = a[n] + (b[n] - a[n]) * k, y = a[n + 1] + (b[n + 1] - a[n + 1]) * k
      if (y > H + 80) return
      ink.save()
      ink.translate(x, y)
      ink.rotate(a[n + 2] + (b[n + 2] - a[n + 2]) * k)
      ink.font = p.font
      ink.fillStyle = Math.hypot(x - cx, y - cy) < far ? inked : p.color
      ink.fillText(p.t, 0, p.base)
      ink.restore()
    })
    if (t >= T) return
    const c = at(t), dx = c.x - px, dy = c.y - py, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len
    ink.lineCap = 'round'
    for (let s = R + 4, i = 0; s < len && c.y - uy * s > -30; s += 17, i++) { // chain, link by link
      const x = c.x - ux * s, y = c.y - uy * s
      ink.strokeStyle = i % 2 ? '#3b3f4a' : '#6d7280'
      ink.lineWidth = i % 2 ? 5 : 9
      ink.beginPath()
      ink.moveTo(x, y)
      ink.lineTo(x - ux * 12, y - uy * 12)
      ink.stroke()
    }
    const s = ink.createRadialGradient(c.x - R * 0.35, c.y - R * 0.4, R * 0.08, c.x, c.y, R)
    s.addColorStop(0, '#a9afbd')
    s.addColorStop(0.25, '#5c6270')
    s.addColorStop(0.75, '#262932')
    s.addColorStop(1, '#14161c')
    ink.fillStyle = s
    ink.beginPath()
    ink.arc(c.x, c.y, R, 0, 7)
    ink.fill()
  }
  /** Everything that hits something between two moments of the film, whichever way it runs. */
  let heard = back ? dur : 0
  const hear = (t) => {
    const [a, b] = heard < t ? [heard, t] : [t, heard]
    heard = t
    if (a <= T / 2 && b > T / 2) sound.thud()
    let n = 0, hard = 0
    for (let f = Math.ceil(a * fps); f < b * fps; f++) if (hits[f * 2]) { n += hits[f * 2]; hard = Math.max(hard, hits[f * 2 + 1]) }
    if (n) sound.knock(n, hard, 1 - t / dur)
  }
  draw(back ? dur : 0)
  let t = 0
  return play((dt) => {
    t = Math.min(dur, t + dt * (back ? 1.15 : 1))
    moment(t)
    const at = back ? dur - t : t
    hear(at)
    draw(at)
    return t < dur
  })
}

/** Backspace over everything in sight. */
function erase(nodes, seconds = 0.42) {
  let t = 0
  return play((dt) => {
    const k = Math.min(1, (t += dt) / seconds)
    hideFrom(nodes.map(({ node }) => ({ node, from: Math.ceil(node.length * (1 - k)) })))
    return k < 1
  })
}

/** Everything in sight is typed back in at once, each line with its own cursor. */
function retype(nodes) {
  const color = getComputedStyle(root).getPropertyValue('--cursor'), r = document.createRange()
  const jobs = nodes.map(({ node, top }) => ({ node, start: (Math.max(0, top) * 0.55 + Math.random() * 90) / 1000, speed: Math.max(55, node.length) }))
  let t = 0
  return play((dt) => {
    t += dt
    let left = 0
    clearAir()
    ink.fillStyle = color
    hideFrom(jobs.map(({ node, start, speed }) => {
      const from = Math.max(0, Math.min(node.length, Math.floor((t - start) * speed)))
      if (from < node.length) {
        left++
        if (from > 0) {
          r.setStart(node, from - 1)
          r.setEnd(node, from)
          const b = r.getBoundingClientRect(), s = Math.min(14, b.height * 0.2)
          ink.fillRect(b.right + 2, b.bottom - s * 1.6, s, s)
          ink.fillRect(b.right + 2 + s * 1.2, b.bottom - s * 1.6, s, s)
        }
      }
      return { node, from }
    }))
    if (!left) clearAir()
    return left > 0
  })
}

/* ---------- The two pages in one ---------- */
const button = $('#flip')
function swap(broken) {
  now.broken = broken
  root.classList.toggle('broken', broken)
  for (const { el, yes, no } of words) el.textContent = broken ? no : yes
  for (const s of $$('span', button)) s.textContent = (broken ? 'Fix ' : 'Break ') + (s.className === 'full' ? 'this page' : 'it')
  $('#say').textContent = broken ? 'The page is broken. It now says what went wrong in each project.' : 'The page is fixed.'
}
/** The two versions differ in length, so what was on screen stays there. */
function swapInPlace(broken) {
  const keep = $$('.hero,h2,.job,.piece,.also,footer').find((el) => el.getBoundingClientRect().bottom > 80), was = keep.getBoundingClientRect().top
  swap(broken)
  scrollBy({ top: keep.getBoundingClientRect().top - was, behavior: 'instant' })
}

/** The name on the table goes along. It waits if it's still on its way, and so does this if the table is. */
let down = false
const drop = (broken) => { down = broken; const r = table.rigged(); (broken ? r?.fall() : r?.rise())?.catch((e) => console.warn(e)) }
table.whenReady(() => { if (down) drop(true) })

const hold = (e) => e.preventDefault()
const once = (at, run) => { let done = false; return (t) => { if (!done && t >= at) { done = true; run() } } }

export const isBroken = () => now.broken

export async function flip(broken = !now.broken) {
  if (now.busy || broken === now.broken) return
  now.busy = true
  if (broken) globalThis.kt?.('play', 'broke')
  on.start()
  let wrecked = false
  const wreck = () => { if (!wrecked) { wrecked = true; on.wreck(broken) } }
  try {
    if (calm || !canHide) {
      swapInPlace(broken)
      drop(broken)
    } else {
      addEventListener('wheel', hold, { passive: false })
      addEventListener('touchmove', hold, { passive: false })
      await Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 20px "JetBrains Mono"`))).catch(() => {})
      glowFor(6000)
      fit()
      const before = inSight()
      if (broken) {
        const film = filmOf(pieces(before))
        hideAll(before)
        root.classList.add('smashing')
        drop(true)
        await show(film, false, once(0.52, wreck))
        swapInPlace(true)
        const after = inSight()
        hideAll(after)
        flood.style.visibility = 'hidden'
        root.classList.remove('smashing', 'turning')
        look.paint()
        await retype(after)
      } else {
        // Time runs backwards: the letters get up from the floor and the ball puts them back.
        await erase(before)
        root.classList.add('smashing')
        swapInPlace(false)
        const after = inSight(), film = filmOf(pieces(after))
        hideAll(after)
        drop(false)
        await show(film, true, once(1.5, wreck)) // done when the ball swings back up
      }
    }
  } catch (e) {
    console.warn(e)
    if (now.broken !== broken) swapInPlace(broken)
  } finally {
    // Whatever happened, the page is whole or broken now, and never in between.
    wreck()
    gone?.clear()
    clearAir()
    flood.style.visibility = 'hidden'
    root.classList.remove('smashing', 'turning')
    look.paint()
    removeEventListener('wheel', hold)
    removeEventListener('touchmove', hold)
    now.busy = false
  }
  on.end(broken)
}
button.addEventListener('click', () => flip())
