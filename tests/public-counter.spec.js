import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const script = await readFile(new URL('../assets/site.js', import.meta.url), 'utf8')
const home = await readFile(new URL('../index.html', import.meta.url), 'utf8')

async function open(page) {
  // Local fixture under the canonical origin. No request can leave the test.
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto('https://harry.kaonis.com/?q=private#private')
  await page.evaluate(html => {
    const work = new DOMParser().parseFromString(html, 'text/html').querySelector('#work')
    document.body.append(work)
    window.interactions = []
    window.fetch = async (url, init) => { window.interactions.push([url, init]); return new Response() }
    document.addEventListener('click', event => event.preventDefault())
  }, home)
  await page.addScriptTag({ content: script })
}
test('counts the latest opened project once and no typed data', async ({ page }) => {
  await open(page)
  const events = await page.evaluate(() => {
    for (const id of ['goev', 'rigged', 'rigged']) document.querySelector('.' + id + ' .go').click()
    window.kt('form', 'opened')
    window.kt('email', 'contact')
    return window.interactions.filter(([u]) => u.endsWith('?op=aggregate-v2'))
  })
  const actions = events.map(([,req]) => JSON.parse(req.body))
  expect(actions.filter(a => a.n !== 'project_seen')).toEqual([
    {v:2,n:'project_opened',l:'goev'},
    {v:2,n:'project_opened',l:'rigged'},
    {v:2,n:'contact_after_project',l:'rigged'},
  ])
  for (const name of ['goev','rigged']) {
    expect(actions.filter(a => a.n === 'project_seen' && a.l === name)).toHaveLength(1)
  }
  for (const [,req] of events) {
    expect(req.credentials).toBe('omit')
    expect(req.referrerPolicy).toBe('no-referrer')
    expect(req.body).not.toContain('private')
  }
})
test('browser privacy signal disables both counters', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', {value:true}))
  await open(page)
  await page.evaluate(() => document.getElementById('viperbar').click())
  expect(await page.evaluate(() => window.interactions)).toEqual([])
})

test('engagement pauses when hidden or idle and counts accepted sends only once', async ({page}) => {
  await page.clock.install()
  await page.addInitScript(() => Object.defineProperty(document, 'referrer', { value: 'https://www.google.gr/private?q=secret' }))
  await open(page)
  const messages = () => page.evaluate(() => window.interactions
    .filter(([url]) => url.endsWith('?op=engage')).map(([,req]) => JSON.parse(req.body)))
  const expected = n => ({v:1,n,lang:'en',channel:'search'})
  await page.clock.runFor(10000)
  const hide = hidden => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { value:hidden, configurable:true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await hide(true)
  await page.clock.runFor(130000)
  await hide(false)
  expect(await messages()).toEqual([expected('open')])
  const wake = () => page.evaluate(() => document.dispatchEvent(new Event('scroll')))
  await wake()
  await page.clock.runFor(120000)
  expect(await messages()).toEqual(['open','active30'].map(expected))
  for (let i=0; i<3; i++) {
    await wake()
    await page.clock.runFor(31000)
  }
  await page.evaluate(() => {
    window.kt('email', 'contact')
    window.kt('form', 'opened')
    window.kt('form', 'failed')
    window.kt('form', 'sent')
    window.kt('form', 'sent')
  })
  expect(await messages()).toEqual(['open','active30','active120','outcome','success'].map(expected))
})

test('a background load starts measuring on first display', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => Object.defineProperty(document, 'hidden', { value:true, configurable:true }))
  await open(page)
  const events = () => page.evaluate(() => window.interactions
    .filter(([url]) => url.endsWith('?op=engage')).map(([,req]) => JSON.parse(req.body).n))
  await page.clock.runFor(45000)
  expect(await events()).toEqual([])
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value:false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(29000)
  expect(await events()).toEqual(['open'])
  await page.clock.runFor(2000)
  expect(await events()).toEqual(['open','active30'])
})
