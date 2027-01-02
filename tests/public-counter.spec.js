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
