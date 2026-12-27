// The table at the top: a picture first, then Rigged in a frame. All talk with it goes through `window.rigged` in there.
import { $, wait } from './dom.js'
import * as store from './store.js'

const el = $('#table')
const listeners = []
let coming = null, rigged = null, frame = null

export const table = {
  el,
  rigged: () => rigged,
  /** The engine is here, so throwing a name downloads nothing more. */
  get fetched() { return !!rigged?.has.engine },
  /** `tell(rigged, window, frame)` is called when it is ready to play, just before it shows. */
  whenReady(tell) { listeners.push(tell) },

  /** Brings the frame in, once. It rejects when there is no 3D or a file is missing. Then the picture stays, and it can be tried again. */
  load() {
    return (coming ??= bring().catch((e) => {
      coming = rigged = null
      frame.remove()
      el.classList.remove('on')
      throw e
    }))
  },

  /** The show everybody sees: the ball turns HELLO into the name. */
  async open() {
    const r = await this.load()
    await wait(650)
    await r.open()
    hint(true)
  },

  /** Says why not, if the blocks can't spell it. Rejects when the engine doesn't arrive. */
  async throwName(text) {
    const r = await this.load(), read = r.check(text)
    if (!read.ok) return read
    await r.throwName(read.name)
    frame.title = title(r.debug.game.landed ?? read.name)
    return read
  },

  show(calm) { el.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' }) },
}
const title = (name) => `${name} in wooden blocks on a table`

async function bring() {
  frame = document.createElement('iframe')
  frame.title = title('HARRY KAONIS')
  frame.tabIndex = -1
  frame.src = 'rigged/index.html'
  await new Promise((ok) => { frame.onload = ok; el.append(frame) })
  const w = frame.contentWindow
  if (!w.rigged) throw new Error('Rigged did not start')
  await w.rigged.ready
  rigged = w.rigged
  rigged.onscrub = () => hint(false)
  // After a drag the keyboard belongs to the page again.
  w.addEventListener('pointerup', () => { frame.blur(); focus() })
  for (const tell of listeners) tell(rigged, w, frame)
  el.classList.add('on')
  return rigged
}

/** Nobody needs to be told twice that time can be dragged. */
function hint(on) {
  if (!on) store.set('dragged', '1')
  $('#drag').classList.toggle('ready', on && !store.get('dragged'))
}
