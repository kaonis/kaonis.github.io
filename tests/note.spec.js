import { readFile } from 'node:fs/promises'
import { test, expect } from './help.js'

const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const SORRY = 'That didn’t send, and I’d rather tell you. Here it is as an email instead.'
const said = (page) => page.locator('#said')
const send = (page) => page.locator('#note .press')

/** Stands in for Cloudflare's script: a new token every time. `mode` is `pass`, `slow` (waits for `window.pass()`) `ask` (shows a box and waits for `window.tick()`), `trip` (only the first check fails) or `fail` (they all do). `window.fail()` makes one fail. */
const TURNSTILE_STUB = (mode) => `
  let n = 0, o
  window.mode = ${JSON.stringify(mode)}
  window.checks = window.failures = 0
  window.fail = () => { window.failures++; o['error-callback']('300030') }
  const go = () => setTimeout(() => o.callback('token-' + ++n), 20)
  window.pass = go
  window.tick = () => { o['after-interactive-callback']?.(); go() }
  const start = () => {
    window.checks++
    if (window.mode === 'ask') o['before-interactive-callback']?.()
    else if (window.mode === 'fail' || (window.mode === 'trip' && window.checks === 1)) setTimeout(window.fail, 20)
    else if (window.mode !== 'slow') go()
  }
  window.turnstile = { render(el, options) { o = options; window.asked = { sitekey: o.sitekey, action: o.action }; start(); return 'w' }, reset: start }`

async function open(page, { answer, mode = 'pass', path = '/' } = {}) {
  const got = { messages: [], scripts: 0 }
  await page.addInitScript(() => { if (top === window) { window.counted = []; Object.defineProperty(window, 'kt', { value: (...a) => window.counted.push(a.join(' ')) }) } })
  await page.route(TURNSTILE, (r) => { got.scripts++; return mode === 'blocked' || (mode === 'blocked once' && got.scripts === 1) ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB(mode) }) })
  if (answer) await page.route('http://localhost:4640/message', async (r) => { got.messages.push(r.request().postDataJSON()); await answer(r, got.messages.length) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(path)
  return got
}
const json = (body, status = 200) => (r) => r.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } })
async function fill(page, text = 'Two servers and one of me.') {
  await page.locator('#n-name').fill('Anna')
  await page.locator('#n-mail').fill('anna@example.com')
  await page.locator('#n-text').fill(text)
}
const counted = (page) => page.evaluate(() => window.counted)

test('a message is sent, once, and says so', async ({ page }) => {
  let free
  const got = await open(page, { answer: async (r) => { await new Promise((ok) => { free = ok }); await json({ sent: true })(r) } })
  await expect(page.locator('.promise')).toHaveText('It goes to my inbox. I only use it to reply.')
  expect(got.scripts).toBe(0)
  await fill(page)
  await expect.poll(() => got.scripts).toBe(1)
  expect(await counted(page)).toEqual(['form opened'])
  await send(page).dblclick()
  await expect(send(page)).toHaveText('Sending…')
  await expect(send(page)).toHaveAttribute('aria-disabled', 'true')
  await page.locator('#n-name').press('Enter')
  await expect.poll(() => got.messages.length).toBe(1)
  free()
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
  expect(got.messages).toEqual([{ name: 'Anna', email: 'anna@example.com', text: 'Two servers and one of me.', website: '', token: 'token-1' }])
  for (const f of ['#n-name', '#n-mail', '#n-text']) await expect(page.locator(f)).toHaveValue('')
  await expect(send(page)).toHaveText('Send it')
  expect(await counted(page)).toEqual(['form opened', 'form sent'])
})

test('the published page names its form and Cloudflare’s key for it', async ({ page }) => {
  await open(page, { answer: json({ sent: true }) })
  await page.locator('#n-name').focus()
  await expect.poll(() => page.evaluate(() => window.asked?.action)).toBe('contact')
  expect(await readFile('index.html', 'utf8')).toContain('data-key="0x4AAAAAAHD87Sp_M3G5FJ7X"')
})

test('it says which field needs something, and sends nothing', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }) })
  for (const [field, words, value] of [['#n-name', 'I need a name to say hi to.', 'Anna'], ['#n-mail', 'I need a working email address to reply to.', 'anna@'], ['#n-mail', 'I need a working email address to reply to.', 'anna@example.com'], ['#n-text', 'Even one line helps.', '   ']]) {
    await send(page).click()
    await expect(said(page)).toHaveText(words)
    await expect(page.locator(field)).toBeFocused()
    await expect(page.locator(field)).toHaveAttribute('aria-invalid', 'true')
    await page.locator(field).fill(value)
  }
  await send(page).click()
  await expect(said(page)).toHaveText('Even one line helps.')
  expect(got.messages).toEqual([])
})

test('the server may be stricter about a field than the browser', async ({ page }) => {
  await open(page, { answer: json({ sent: false, why: 'email' }, 400) })
  await fill(page)
  await send(page).click()
  await expect(said(page)).toHaveText('I need a working email address to reply to.')
  await expect(page.locator('#n-mail')).toBeFocused()
})

for (const [why, answer] of Object.entries({
  'a bad request': json({ sent: false, why: 'body' }, 400),
  'forbidden': json({ sent: false }, 403),
  'too many': json({ sent: false }, 429),
  'no mail server': json({ sent: false }, 502),
  'an answer that isn’t sent': json({ sent: false }),
  'HTML': (r) => r.fulfill({ contentType: 'text/html', body: '<h1>Hello</h1>', headers: { 'access-control-allow-origin': '*' } }),
  'no network': (r) => r.abort(),
})) {
  test(`after ${why} it offers an email, and can try again`, async ({ page }) => {
    const got = await open(page, { answer: (r, n) => (n === 1 ? answer(r) : json({ sent: true })(r)) })
    const text = 'Γεια & hello?\n' + 'x'.repeat(1700)
    await fill(page, text)
    await send(page).click()
    await expect(said(page)).toHaveText(`${SORRY} It’s long, so only the beginning fits. Copy all of it`)
    const href = new URL(await said(page).getByRole('link', { name: 'as an email' }).getAttribute('href'))
    expect(href.protocol + href.pathname).toBe('mailto:harry@kaonis.com')
    expect(href.search).not.toContain('+')
    expect(decodeURIComponent(href.search.split('body=')[1]).replaceAll('\r\n', '\n')).toBe(text.slice(0, 1500) + ' […]\n\nAnna')
    await expect(page.locator('#n-text')).toHaveValue(text)
    expect(await counted(page)).toEqual(['form opened', 'form failed'])
    await send(page).click()
    await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
    expect(got.messages.map((m) => m.token)).toEqual(['token-1', 'token-2'])
  })
}

test('it doesn’t wait forever', async ({ page }) => {
  await page.clock.install()
  await open(page, { answer: () => new Promise(() => {}) })
  await fill(page)
  await page.clock.runFor(1000)
  await send(page).click()
  await expect(send(page)).toHaveText('Sending…')
  await page.clock.runFor(10_500)
  await expect(said(page)).toHaveText(SORRY)
})

test('ten seconds are for the check and the message together', async ({ page }) => {
  await page.clock.install()
  await open(page, { answer: () => new Promise(() => {}), mode: 'slow' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => !!window.pass)).toBe(true)
  await send(page).click()
  // Turnstile thinks for eight seconds before it lets us through.
  await page.clock.runFor(8000)
  await page.evaluate(() => window.pass())
  await expect(send(page)).toHaveText('Sending…')
  await page.clock.runFor(2500)
  await expect(said(page)).toHaveText(SORRY)
})

test('a message too long for a link is never cut in silence', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.route((u) => u.pathname === '/', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/data-key="[^"]*"/, 'data-key=""') }) })
  await open(page)
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t }; document.addEventListener('click', (e) => { if (e.target.closest?.('a[href^="mailto:"]')) e.preventDefault() }) })
  const text = 'word '.repeat(380) + 'THE END'
  await page.locator('#n-name').fill('Anna')
  await page.locator('#n-text').fill(text)
  await send(page).click()
  await expect(said(page)).toHaveText('Your email app should be open now. If not, write to harry@kaonis.com. It’s long, so only the beginning fits. Copy all of it')
  await said(page).getByRole('button', { name: 'Copy all of it' }).click()
  await expect(said(page)).toContainText('Copied. Paste it in the email.')
  expect(await page.evaluate(() => window.copied)).toBe(text)
})

test('when Turnstile is blocked it offers an email too', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }), mode: 'blocked' })
  await fill(page)
  await send(page).click()
  await expect(said(page)).toHaveText(SORRY)
  expect(got.messages).toEqual([])
})

test('a check that failed while someone was typing gets one more go', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }), mode: 'trip' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => window.failures)).toBe(1)
  await send(page).click()
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
  expect(got.messages.map((m) => m.token)).toEqual(['token-1'])
  expect(await counted(page)).toEqual(['form opened', 'form sent'])
})

test('a check that fails after “Send it” gets one more go', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }), mode: 'slow' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => window.checks)).toBe(1)
  await send(page).click()
  await page.evaluate(() => window.fail())
  await expect.poll(() => page.evaluate(() => window.checks)).toBe(2)
  await expect(send(page)).toHaveText('Sending…')
  await page.evaluate(() => window.pass())
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
  expect(got.messages).toHaveLength(1)
})

test('a check that fails twice is over, and it offers an email', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }), mode: 'fail' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => window.failures)).toBe(1)
  await send(page).click()
  await expect(said(page)).toHaveText(SORRY)
  // The first, one more, and one that is ready for the next “Send it”.
  await expect.poll(() => page.evaluate(() => window.failures)).toBe(3)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => window.checks)).toBe(3)
  expect(got.messages).toEqual([])
  expect(await counted(page)).toEqual(['form opened', 'form failed'])
})

test('when Turnstile’s script didn’t load it is fetched once more', async ({ page }) => {
  const got = await open(page, { answer: json({ sent: true }), mode: 'blocked once' })
  const lost = page.waitForEvent('requestfailed', (r) => r.url() === TURNSTILE)
  await fill(page)
  await lost
  await send(page).click()
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
  expect(got.scripts).toBe(2)
})

test('a second check doesn’t ask for a tick in a box that is gone', async ({ page }) => {
  await open(page, { answer: json({ sent: true }), mode: 'ask' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => window.checks)).toBe(1)
  await send(page).click()
  await expect(said(page)).toHaveText('One tick in the box above the button, and it’s on its way.')
  await page.evaluate(() => { window.mode = 'slow'; window.fail() })
  await expect(said(page)).toHaveText('')
  await expect(send(page)).toHaveText('Sending…')
  await page.evaluate(() => window.pass())
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
})

test('when Turnstile wants a click it waits for it', async ({ page }) => {
  await page.clock.install()
  const got = await open(page, { answer: json({ sent: true }), mode: 'ask' })
  await fill(page)
  await expect.poll(() => page.evaluate(() => !!window.turnstile)).toBe(true)
  await send(page).click()
  await expect(said(page)).toHaveText('One tick in the box above the button, and it’s on its way.')
  await page.clock.runFor(30_000)
  expect(got.messages).toEqual([])
  await page.evaluate(() => window.tick())
  await page.clock.runFor(1000)
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
})

test('without a key it opens the visitor’s own email program, and says so', async ({ page }) => {
  await page.route((u) => u.pathname === '/', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/data-key="[^"]*"/, 'data-key=""') }) })
  const got = await open(page)
  await expect(page.locator('#n-mail')).toBeHidden()
  await expect(send(page)).toHaveText('Open it as an email')
  await expect(page.locator('.promise')).toHaveText('This opens your email app with the message in it. You press send there.')
  await page.evaluate(() => { document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="mailto:"]'); if (a) { e.preventDefault(); window.mail = a.href } }) })
  await send(page).click()
  await expect(said(page)).toHaveText('I need a name to say hi to.')
  await page.locator('#n-name').fill('Anna')
  await page.locator('#n-text').fill('Hi & bye')
  await send(page).click()
  await expect.poll(() => page.evaluate(() => window.mail)).toBe('mailto:harry@kaonis.com?subject=Hello%20from%20Anna&body=Hi%20%26%20bye%0D%0A%0D%0AAnna')
  await expect(said(page)).toHaveText('Your email app should be open now. If not, write to harry@kaonis.com.')
  await expect(page.locator('#n-text')).toHaveValue('Hi & bye')
  expect(got.scripts).toBe(0)
})

test('“Write to me” goes to the first empty field', async ({ page }) => {
  await open(page)
  await page.locator('[data-write]').first().click()
  await expect(page.locator('#n-name')).toBeFocused()
  await expect(page.locator('#note')).toBeInViewport()
})

test('it says what time it is in Athens', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-28T00:30:00Z') })
  await open(page)
  await expect(page.locator('#clock')).toHaveText('// It’s 02:30 in Athens. I should be asleep. My commit times say otherwise.')
})

test('a honeypot acknowledgement never credits a sent enquiry', async ({page}) => {
  const got = await open(page, {answer: json({sent:true})})
  await fill(page)
  await page.locator('#note [name=website]').evaluate(input => { input.value = 'bot' })
  await send(page).click()
  await expect(said(page)).toHaveText('Got it. I’ll reply to anna@example.com.')
  expect(got.messages[0].website).toBe('bot')
  expect(await counted(page)).toEqual(['form opened'])
  await fill(page)
  await send(page).click()
  await expect.poll(() => counted(page)).toEqual(['form opened','form sent'])
})
