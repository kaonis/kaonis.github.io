// The prompt. Your name gets smashed into blocks, a few words do something else.
import { flip } from './break.js'
import { $, calm, can3D, has3D, now } from './dom.js'
import { look } from './look.js'
import { fillName, write } from './note.js'
import { sound } from './sound.js'
import { table } from './table.js'

/* ---------- What it says. Whatever a visitor typed only ever goes in as plain text. ---------- */
const log = $('#log'), cmd = $('#cmd')
let asked = null
function edges() {
  log.classList.toggle('up', log.scrollTop > 2)
  log.classList.toggle('down', log.scrollTop < log.scrollHeight - log.clientHeight - 2)
}
log.addEventListener('scroll', edges, { passive: true })
addEventListener('resize', edges)

export function print(what, kind) {
  const p = document.createElement('p')
  if (kind) p.className = kind
  p.append(...[what].flat())
  if (kind === 'cmd') asked = p
  log.append(p)
  // The end of the text, but never past the question it answers.
  log.scrollTop = asked?.isConnected ? Math.min(asked.offsetTop, log.scrollHeight) : log.scrollHeight
  edges()
}
const link = (href, textContent, more) => Object.assign(document.createElement('a'), { href, textContent }, more)
const act = (textContent, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent, onclick })
const command = (c) => act(c, () => run(c))
const between = (list, s) => list.flatMap((x, i) => (i ? [s, x] : [x]))
const viperBarLink = () => {
  const a = link('https://github.com/kaonis/viperbar', 'viperbar')
  Object.assign(a.dataset, { event: 'outbound', track: 'viperbar' })
  return a
}
const cv = (text) => {
  const a = link('Harry_Kaonis_CV.pdf', text, { download: '' })
  Object.assign(a.dataset, { event: 'cv', track: 'terminal' })
  return a
}

/* ---------- What it knows ---------- */
let vim = false
const say = {
  help() {
    print(between(['whoami', 'ls', 'git log', 'cv', 'write', 'dark', 'break', 'sudo hire harry'].map(command), '  '))
    print('Anything else gets smashed into blocks.', 'dim')
  },
  whoami: () => print('harry. Senior full-stack engineer, Athens. Tabs > spaces (fight me).'),
  ls: () => print(between([link('https://goev.gr/', 'goev'), link('https://genesis.kaonis.com/', 'genesis'), link('https://mip.kaonis.com/', 'mip'), link('https://rigged.kaonis.com/', 'rigged'), link('https://github.com/kaonis/woly-server', 'woly'), viperBarLink(), link('https://ilioupoli.app/', 'ilioupoli.app')], '  ')),
  'git log'() {
    for (const s of ['05:52  stop showing success on failed forms', '01:21  Recover WebKit checkpoint writes', '12:54  Fix email link syntax in contact section']) print(s)
    print('Real commits. The first two were at night.', 'dim')
  },
  cv: () => print(['Here: ', cv('Harry_Kaonis_CV.pdf')]),
  email: () => print(link('mailto:harry@kaonis.com', 'harry@kaonis.com')),
  sound() {
    if (!sound.here) return print('Nothing to hear here.')
    sound.set(!sound.on)
    print(sound.on ? 'Sound on. Break something.' : 'Sound off.')
  },
  break: () => (now.broken ? print('Already broken. Try fix.') : flip(true)),
  fix: () => (now.broken ? flip(false) : print('Nothing to fix. That’s a first.')),
  dark() { look.set(true); print('Lights off, lamp on.') },
  light() { look.set(false); print('Good morning.') },
  write: () => write(),
  async 'sudo hire harry'() {
    print(['Permission granted. ', link('mailto:harry@kaonis.com?subject=sudo%20hire%20harry', 'Write the email'), ' or ', cv('read the CV first'), '.'])
    if (!has3D || now.broken) return
    const how = await smash('Hired')
    if (how === 'landed' && !now.broken) table.rigged().celebrate(9, 2.4)
    if (how === 'failed') print('The physics didn’t arrive. The offer stands.')
  },
  'hire harry': () => print(['Permission denied. Try ', command('sudo hire harry'), '.']),
  'rm -rf /': () => flip(),
  vim() { vim = true; print('You’re in vim now. Good luck.') },
  exit: () => print('There’s no exit. There’s an email button, though.'),
  coffee: () => print('Already had it.'),
  'npm install': () => print('added 1,204 packages. 0 of them looked at.'),
  'git blame': () => print('It was me. It’s always me.'),
  pwd: () => print('/athens/desk/2nd-coffee'),
  clear() { log.replaceChildren(); edges() },
}
Object.assign(say, { sudo: say['hire harry'], '?': say.help, man: say.help })

/* ---------- A name ---------- */
let latest = 0, fetching = false
/** Says how it went: `landed`, `odd` (the reason is printed), `late` (another name came in between) or `failed`. */
async function smash(name) {
  const me = ++latest
  table.show(calm)
  try {
    const read = (await table.load()).check(name)
    if (!read.ok) { print(read.why); return 'odd' }
    if (!table.fetched && !fetching) {
      fetching = true
      print('Fetching the physics (3 MB)…', 'dim')
    }
    await table.throwName(name)
    return me === latest ? 'landed' : 'late'
  } catch (e) {
    console.warn(e)
    return me === latest ? 'failed' : 'late'
  } finally {
    if (me === latest) fetching = false
  }
}
const greet = (name, mine) => print([`Nice to meet you, ${name}. `, act('Leave me a note', () => write()), mine ? ', your name’s already on it.' : '.'])

async function meet(name) {
  if (!has3D) {
    greet(name, fillName(name))
    // Without 3D there's nothing to offer. Someone who asked for calm may still want to see it.
    if (calm && can3D) print(act('Throw it anyway (3 MB, it moves)', () => smash(name).then((how) => { if (how === 'failed') print('The physics didn’t arrive. The name in the form did.') })))
    return
  }
  const how = await smash(name)
  if (how === 'odd' || how === 'late') return
  const mine = fillName(name)
  if (how === 'failed') return print(mine ? 'The physics didn’t arrive. The name in the form did.' : 'The physics didn’t arrive. The form still works.')
  globalThis.kt?.('play', 'threw')
  greet(name, mine)
}

export async function run(text) {
  const t = text.trim().replace(/\s+/g, ' '), key = t.toLowerCase()
  if (!t) return
  print(t, 'cmd')
  if (vim) {
    if (/^:(q|wq|q!|x)$/.test(key)) { vim = false; print('You got out. Most people never do.') }
    else print('Still in vim. (:q)')
    return
  }
  if (Object.hasOwn(say, key)) return say[key]()
  return meet(t)
}

/* ---------- Typing ---------- */
const field = () => {
  cmd.parentElement.style.setProperty('--at', cmd.selectionStart ?? cmd.value.length)
  cmd.classList.toggle('long', cmd.scrollWidth > cmd.clientWidth + 2)
}
for (const e of ['input', 'keyup', 'click', 'focus', 'select']) cmd.addEventListener(e, field)
$('#type').addEventListener('submit', (e) => {
  e.preventDefault()
  const t = cmd.value.trim() || 'help'
  cmd.value = ''
  field()
  if (matchMedia('(pointer: coarse)').matches) cmd.blur()
  run(t)
})
// Start typing while the prompt is on screen and it goes in the prompt.
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || e.key === ' ' || document.activeElement?.matches('input,textarea,button,a,summary')) return
  const b = $('#type').getBoundingClientRect()
  if (b.top > 0 && b.bottom < innerHeight) cmd.focus({ preventScroll: true })
})

field()
print('You found the prompt. Type your name and press Enter.')
print(['Or start with ', command('help'), '.'], 'dim')
$('#type button').disabled = false // the HTML keeps it off until somebody listens
