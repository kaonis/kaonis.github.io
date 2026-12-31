// The first line, typed by someone who changes their mind.
import { $, calm, wait } from './dom.js'

const line = $('#line'), real = line.textContent
let intro = 0

export function cancelLine() {
  intro++
  line.replaceChildren(real)
  line.style.minHeight = ''
}

export async function typeLine() {
  if (calm) return
  const me = ++intro
  line.style.minHeight = line.offsetHeight + 'px'
  const live = document.createElement('span'), text = document.createTextNode(''), cursor = document.createElement('span'), full = document.createElement('span')
  live.setAttribute('aria-hidden', 'true')
  live.setAttribute('data-nosnippet', '') // Keep the temporary joke out of search previews.
  cursor.className = 'cursor'
  full.className = 'unseen'
  full.textContent = real // for screen readers, who shouldn't have to hear the typing
  live.append(text, cursor)
  line.replaceChildren(live, full)
  const blink = (on) => { cursor.style.animation = on ? '' : 'none' }
  const put = async (s, ms) => { for (const c of s) { if (me !== intro) return; text.data += c; await wait(ms * (0.6 + Math.random() * 0.9)) } }
  const rub = async (n) => { while (n--) { if (me !== intro) return; text.data = text.data.slice(0, -1); await wait(24) } }
  blink(false)
  await wait(350)
  await put('I build apps that never crash.', 34)
  blink(true)
  await wait(850)
  blink(false)
  await rub('apps that never crash.'.length)
  await wait(180)
  await put(real.slice('I build '.length), 26)
  blink(true)
  await wait(1400)
  if (me === intro) cancelLine()
}
