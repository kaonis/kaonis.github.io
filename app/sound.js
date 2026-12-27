// Off until someone asks for it. Rigged makes its knocks and thuds out of thin air, and the rest of the page borrows them.
import { $, root } from './dom.js'
import * as store from './store.js'
import { table } from './table.js'

const ears = $('#ears')
let made = null
let few = 0, hard = 0, last = 0
let tapped = false
const wake = () => { tapped = true; if (sound.on) made?.wake() }

export const sound = {
  on: false,
  get here() { return !ears.hidden },
  /** There is nothing to hear without the blocks. */
  hide() { ears.hidden = true },
  set(on, save = true) {
    this.on = on
    ears.setAttribute('aria-pressed', on)
    if (save) store.set('sound', on ? 'on' : 'off')
    made?.set(on)
    if (on && save) { wake(); this.taste() }
  },
  /** Three blocks tapped together: wood sounds different from glass. */
  taste() { if (this.on) made?.taste() },
  thud() { if (this.on) made?.thud() },
  /** Many small hits become a few knocks, or it turns into noise. */
  knock(count, strength, part) {
    if (!this.on || !made) return
    few += count
    hard = Math.max(hard, strength)
    const time = performance.now()
    if (time - last < 45) return
    made.knock(few, hard, part)
    few = hard = 0
    last = time
  },
}
ears.addEventListener('click', () => sound.set(!sound.on))
sound.set(store.get('sound') === 'on', false)

/** Someone who left it on last time still has to tap or type first. That's the browser's rule, and a good one. */
const TAPS = ['pointerdown', 'keydown']
for (const e of TAPS) addEventListener(e, wake, { passive: true })

table.whenReady((rigged, w) => {
  made = rigged.sound
  ears.hidden = false
  made.through(AudioContext) // the tap happens on this page, and browsers only allow sound where the tap was
  made.set(sound.on)
  // Out of sight, out of earshot. And while the page breaks, its own ball makes the thud.
  made.allow = (what) => sound.on && table.el.getBoundingClientRect().bottom > 120 && !(what === 'thud' && root.classList.contains('smashing'))
  if (tapped) wake()
  for (const e of TAPS) w.addEventListener(e, wake, { passive: true })
})
