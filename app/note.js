// The contact form. It sends to a small worker that mails me the message. When that fails, or before it exists, it becomes an ordinary email.
import { $, $$, calm } from './dom.js'

const form = $('#note'), button = $('button', form), said = $('#said'), { address, key } = form.dataset
const name = $('#n-name'), mail = $('#n-mail'), text = $('#n-text')
const NEEDS = new Map([[name, 'I need a name to say hi to.'], [mail, 'I need a working email address to reply to.'], [text, 'Even one line helps.']])
/** The longest anybody waits for an answer, and the longest text that fits in the link of an email. */
const LIMIT = 10_000, FITS = 1500
const count = (label) => globalThis.kt?.('form', label)

/* ---------- As an ordinary email ---------- */
const MINE = 'harry@kaonis.com'
function asEmail() {
  const who = name.value.trim(), all = [...text.value.trim()], body = all.slice(0, FITS).join('') + (all.length > FITS ? ' […]' : '') + `\n\n${who}`
  return Object.assign(document.createElement('a'), {
    href: `mailto:${MINE}?subject=${encodeURIComponent(`Hello from ${who}`)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`,
  })
}

/** Nobody's words get lost in silence. */
function rest() {
  if ([...text.value.trim()].length <= FITS) return []
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Copy all of it' })
  b.onclick = async () => {
    text.select() // so that it can be copied by hand if the browser says no
    try {
      await navigator.clipboard.writeText(text.value.trim())
      b.replaceWith('Copied. Paste it in the email.')
    } catch { b.replaceWith('It’s selected in the form now. Copy it from there.') }
  }
  return [' It’s long, so only the beginning fits. ', b]
}

/* ---------- Turnstile, Cloudflare's check for robots. Nothing of it is fetched before someone touches the form. ---------- */
const robot = { widget: null, token: '', asks: false, failed: false, tell() {} }
let touched = false
function touch() {
  if (touched) return
  touched = true
  count('opened')
  if (key) fetchRobot()
}
function fetchRobot() {
  robot.failed = false
  const change = (what) => () => { Object.assign(robot, what); robot.tell() }
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onerror = () => { s.remove(); change({ failed: true })() }
  s.onload = () => {
    robot.widget = globalThis.turnstile.render('#human', {
      sitekey: key,
      action: 'contact', // the worker takes no other
      appearance: 'interaction-only',
      callback: (token) => change({ token, asks: false, failed: false })(),
      'expired-callback': change({ token: '' }),
      'error-callback': () => { change({ failed: true })(); return true },
      'before-interactive-callback': change({ asks: true }),
      'after-interactive-callback': change({ asks: false }),
    })
  }
  document.head.append(s)
}
/** Runs out after ten seconds. The time in which a visitor is asked to do something doesn't count. */
function patience() {
  let left = LIMIT, since = Date.now()
  return {
    pause() { left -= Date.now() - since; since = Infinity },
    go() { if (since === Infinity) since = Date.now() },
    get left() { return Math.max(0, since === Infinity ? left : left - (Date.now() - since)) },
  }
}
/** Resolves with a token. A check that failed gets one more go. It rejects when that fails too, or when patience runs out. */
const person = (time) => new Promise((ok, no) => {
  let timer = 0, again = false
  const end = (how) => { clearTimeout(timer); robot.tell = () => {}; how() }
  const late = () => end(() => no(new Error('Turnstile took too long')))
  robot.tell = () => {
    clearTimeout(timer)
    if (robot.token) { time.go(); return end(() => ok(robot.token)) }
    if (robot.failed) {
      if (again) return end(() => no(new Error('Turnstile failed')))
      again = true
      say()
      another()
      return robot.tell()
    }
    if (robot.asks) {
      time.pause()
      say('One tick in the box above the button, and it’s on its way.')
    } else {
      time.go()
      timer = setTimeout(late, time.left)
    }
  }
  robot.tell()
})
/** Every token works once. */
function another() {
  Object.assign(robot, { token: '', asks: false })
  if (robot.widget !== null) { robot.failed = false; globalThis.turnstile.reset(robot.widget) }
  else if (robot.failed) fetchRobot()
}

/* ---------- Sending ---------- */
const say = (...what) => said.replaceChildren(...what)
function missing(field) {
  field.setAttribute('aria-invalid', 'true')
  say(NEEDS.get(field))
  field.focus()
}
let sending = false
function busy(on) {
  sending = on
  button.setAttribute('aria-disabled', on)
  button.textContent = on ? 'Sending…' : 'Send it'
}

async function send() {
  const message = { name: name.value.trim(), email: mail.value.trim(), text: text.value.trim(), website: form.elements.website.value }
  const time = patience(), stop = new AbortController()
  let timer = 0
  busy(true)
  say()
  try {
    message.token = await person(time)
    say()
    timer = setTimeout(() => stop.abort(), time.left)
    const r = await fetch(`${address}/message`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(message), signal: stop.signal })
    const answer = await r.json(), field = form.elements[answer.why]
    if (answer.sent !== true && NEEDS.has(field)) return missing(field)
    if (!r.ok || answer.sent !== true) throw new Error(`The answer was ${r.status}`)
    form.reset()
    say(`Got it. I’ll reply to ${message.email}.`)
    // The mail worker acknowledges a filled honeypot without forwarding it.
    if (!message.website) count('sent')
  } catch (e) {
    console.warn(e)
    const link = asEmail()
    link.textContent = 'as an email'
    say('That didn’t send, and I’d rather tell you. Here it is ', link, ' instead.', ...rest())
    count('failed')
  } finally {
    clearTimeout(timer)
    busy(false)
    another()
  }
}

form.addEventListener('focusin', touch)
form.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'))
form.addEventListener('submit', (e) => {
  e.preventDefault()
  if (sending) return
  touch()
  const bad = [...NEEDS.keys()].find((f) => (key || f !== mail) && (!f.value.trim() || !f.checkValidity()))
  if (bad) return missing(bad)
  if (key) return send()
  const link = asEmail()
  form.append(link)
  link.click()
  link.remove()
  say(`Your email app should be open now. If not, write to ${MINE}.`, ...rest())
})
if (!key) {
  $('.reply', form).hidden = true
  button.textContent = 'Open it as an email'
  $('.promise', form).textContent = 'This opens your email app with the message in it. You press send there.'
}

/* ---------- For the rest of the page ---------- */
let given = ''
/** Puts a name in the form, unless the visitor typed another one there. */
export function fillName(value) {
  if (name.value && name.value !== given) return false
  name.value = given = value
  return true
}
/** Go to the form, with the first empty line ready to type in. */
export function write() {
  $('#contact').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
  const next = [...NEEDS.keys()].find((f) => !f.value.trim() && f.offsetParent) ?? text
  next.focus({ preventScroll: true })
}
for (const el of $$('[data-write]')) el.addEventListener('click', (e) => { e.preventDefault(); write() })

function tellTime() {
  const now = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Athens' }).format(new Date()), h = +now.slice(0, 2)
  $('#clock').textContent = `// It’s ${now} in Athens. ` + (h < 7 ? 'I should be asleep. My commit times say otherwise.' : h < 18 ? 'Good time to write.' : 'Side-project hours.')
}
tellTime()
setInterval(tellTime, 30_000)
button.disabled = false // the HTML keeps it off until somebody listens
