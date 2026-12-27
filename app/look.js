// Dark and light, the colours of the table, and the lamp that follows the mouse.
import { $, calm, now, root } from './dom.js'
import * as store from './store.js'
import { table } from './table.js'

/** What the table and the paper look like: whole, broken, and the ink on paper. The same values as in style.css. */
const LOOKS = { light: [[35, 59, 162], [251, 251, 248], '#2a8f62'], dark: [[19, 31, 92], [18, 17, 16], '#6ee7b7'] }
/** The lamps in Rigged's scene change every colour a bit. Measured, then turned around. */
const LAMPS = { wood: [[0.0056, 0.0052, 0.0047], [1.155, 1.1, 1.01]], glass: [[0.0038, 0.0038, 0.0044], [0.76, 0.796, 0.916]] }
/** Painted wood by day, glass by night. */
const material = () => (look.dark ? 'glass' : 'wood')
function forTable(colour) {
  const [low, gain] = LAMPS[material()]
  return colour.map((v, i) => {
    const x = v / 255, linear = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    return Math.max(0, (linear - low[i]) / gain[i])
  })
}

const lampButton = $('#lamp'), hero = table.el.parentElement
let worn = '', changed = () => {}, held = () => {}

export const look = {
  get dark() { return root.classList.contains('dark') },
  get paper() { return LOOKS[this.dark ? 'dark' : 'light'][1] },
  get ink() { return LOOKS[this.dark ? 'dark' : 'light'][2] },
  /** `repaint()` after a switch, and `lamp(x, y, on)` whenever the light moves. */
  tell(repaint, lamp) { changed = repaint; held = lamp },

  set(dark, save = true) {
    if (now.busy) return
    root.classList.toggle('dark', dark)
    lampButton.setAttribute('aria-pressed', dark)
    this.paint()
    changed(save)
    glowFor(900)
    if (!save) return
    store.set('mode', dark ? 'dark' : 'light')
    if (dark && !calm) {
      root.classList.add('flick')
      setTimeout(() => root.classList.remove('flick'), 750)
    }
  },

  /** Paints the table. Inside the circle (in the table's pixels) it has already changed sides. */
  paint(x = 0, y = 0, far = 0) {
    if (!far) $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--deep').trim()
    const r = table.rigged()
    if (!r) return
    const [whole, wreck] = LOOKS[this.dark ? 'dark' : 'light'].slice(0, 2).map(forTable)
    if (worn !== material()) r.wear((worn = material()), worn === 'glass')
    if (far) r.paint(whole, wreck, x, y, far)
    else r.paint(now.broken ? wreck : whole, whole, 0, 0, -1)
  },
}
lampButton.addEventListener('click', () => look.set(!look.dark))

/* The light follows the mouse, a little late. */
const beam = { x: innerWidth / 2, y: 0, on: 0, to: { x: 0, y: 0, on: 0 }, last: 0, busy: false }
const rem = () => parseFloat(getComputedStyle(root).fontSize)
/** How far below the top of the table the light hangs when nobody holds it. */
const rest = () => Math.min(13.5 * rem(), 0.3 * innerWidth)
/** The page draws the pool of light, and Rigged's table gets the same one, under the blocks. */
function glow() {
  const r = table.rigged()
  if (!r) return
  const W = innerWidth, moved = (n) => parseFloat(hero.style.getPropertyValue(n)) || 0
  r.glow(W / 2 + moved('--glow-x'), rest() + moved('--glow-y'), Math.min(48 * rem(), 0.85 * W), Math.min(27 * rem(), 0.62 * W), look.dark && !now.broken ? +getComputedStyle(hero, '::after').opacity : 0)
}
let glowing = 0
/** Keeps up with the page while the lamp flickers or the page turns. */
export function glowFor(ms) {
  const running = !!glowing
  glowing = Math.max(glowing, performance.now() + ms)
  const frame = () => {
    glow()
    if (performance.now() < glowing) requestAnimationFrame(frame)
    else glowing = 0
  }
  if (!running) frame()
}
addEventListener('resize', () => glowFor(100))

function swing(time) {
  const { to } = beam, k = 1 - Math.exp(-Math.min(0.05, Math.max(0, time - beam.last) / 1000) * 11)
  beam.last = time
  for (const n of ['x', 'y', 'on']) beam[n] += (to[n] - beam[n]) * k
  const still = Math.abs(to.x - beam.x) + Math.abs(to.y - beam.y) < 1 && Math.abs(to.on - beam.on) < 0.004
  if (still) Object.assign(beam, to)
  const b = table.el.getBoundingClientRect(), side = (v) => Math.max(-1, Math.min(1, v))
  if (b.bottom > 0) {
    const { on } = beam, x = side((beam.x - innerWidth / 2) / (innerWidth / 2)), y = side((beam.y - b.top - b.height / 2) / (innerHeight * 0.6))
    // The light sits right on the pointer, and dims over the words so that they stay easy to read.
    const low = Math.max(0, Math.min(1, (beam.y - b.bottom + 40) / 120))
    hero.style.setProperty('--glow-x', `${((beam.x - innerWidth / 2) * on).toFixed(1)}px`)
    hero.style.setProperty('--glow-y', `${((beam.y - b.top - rest()) * on).toFixed(1)}px`)
    hero.style.setProperty('--glow', (1 - 0.3 * low * on).toFixed(3))
    glow()
    const r = table.rigged()
    r?.lamp(-34 + (x * 46 + 34) * on, -26 + (y * 40 + 26) * on)
    r?.under(beam.x - b.left, beam.y - b.top, on)
  }
  held(beam.x, beam.y, beam.on)
  if (still) beam.busy = false
  else requestAnimationFrame(swing)
}
function carry(x, y, on) {
  if (calm) return
  if (!beam.on && on) Object.assign(beam, { x, y })
  beam.to = { x, y, on }
  if (beam.busy) return
  beam.busy = true
  beam.last = performance.now()
  requestAnimationFrame(swing)
}
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') carry(e.clientX, e.clientY, 1) }, { passive: true })
root.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') carry(beam.to.x, beam.to.y, 0) })

table.whenReady((_, w, frame) => {
  worn = ''
  look.paint()
  glowFor(100)
  // Over the frame the page doesn't hear of the mouse by itself.
  w.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    const b = frame.getBoundingClientRect()
    carry(e.clientX + b.left, e.clientY + b.top, 1)
  }, { passive: true })
})
