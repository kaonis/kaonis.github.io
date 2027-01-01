import { test, expect, LINKEDIN, GITHUB } from './help.js'

const HEADLINE = 'I build React apps that stay fast when the data won’t sit still.'
const WIDTHS = [320, 360, 375, 390, 560, 768, 769, 900, 1280, 1900]

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('the headings and projects are in order', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1, h2')).toHaveText(['Harry Kaonis', 'Where I’ve worked', 'Things I’ve shipped (that didn’t crash… much)', 'Hiring a senior React or full-stack engineer? Tell me what’s hard about it.'])
    await expect(page.locator('#line')).toHaveText(HEADLINE)
    await expect(page.locator('#work h3')).toHaveText(['GoEV.gr', 'Genesis', 'MIP', 'Rigged'])
  })

  test('every link leads where it says', async ({ page, request }) => {
    await page.goto('/')
    const links = (where, name) => page.locator(where).getByRole('link', { name, exact: true })
    for (const where of ['header', 'footer']) {
      await expect(links(where, 'GitHub')).toHaveAttribute('href', GITHUB)
      await expect(links(where, 'LinkedIn')).toHaveAttribute('href', LINKEDIN)
    }
    await expect(links('footer', 'harry@kaonis.com')).toHaveAttribute('href', 'mailto:harry@kaonis.com')
    for (const [name, href] of Object.entries({ 'Visit GoEV.gr': 'https://goev.gr/', 'Play Genesis': 'https://genesis.kaonis.com/', 'Read the Genesis case study': '/genesis/', 'Open the viewer': 'https://mip.kaonis.com/', 'Play it full screen': 'https://rigged.kaonis.com/', 'ViperBar': 'https://github.com/kaonis/viperbar', 'Read the code': 'https://github.com/kaonis/rigged' }))
      await expect(links('#work', name)).toHaveAttribute('href', href)
    await expect(links('#shortlist', 'preview of Shortlist')).toHaveAttribute('href', 'assets/projects/shortlist.svg')
    const cv = page.getByRole('link', { name: 'Download CV (PDF)' })
    await expect(cv).toHaveCount(2)
    const answer = await request.get('/' + (await cv.first().getAttribute('href')))
    expect(answer.status()).toBe(200)
    expect(answer.headers()['content-type']).toBe('application/pdf')
  })

  test('what needs scripts is not shown, and everything else is', async ({ page }) => {
    await page.goto('/')
    for (const no of ['#note', '#term', '#flip', '#lamp', '#ears']) await expect(page.locator(no)).toBeHidden()
    await expect(page.locator('footer .mail')).toBeVisible()
    await expect(page.getByText('Ported the algorithms of a 2015 Java viewer')).toBeVisible()
    const poster = page.locator('.table img:visible')
    await expect(poster).toHaveCount(1)
    await expect(poster).toHaveAttribute('fetchpriority', 'high')
    await expect(poster).not.toHaveAttribute('loading', 'lazy')
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.getByRole('link', { name: 'AI Agent Sprint', exact: true })).toHaveAttribute('href', '/ai-agent-sprint/')
  })

  test('old and new addresses inside the page exist', async ({ page }) => {
    await page.goto('/')
    for (const id of ['experience', 'work', 'contact', 'about', 'projects', 'genesis', 'shortlist']) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1)
  })
})

test('at every width the page fits and the header is one line', async ({ page }) => {
  await page.goto('/')
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    const seen = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.bar > *')].map((el) => ({ box: el.getBoundingClientRect(), what: el.className || el.id })).filter((i) => i.box.width)
      return { over: document.documentElement.scrollWidth - innerWidth, high: document.querySelector('.bar').offsetHeight, items: items.map(({ box, what }) => ({ what, left: box.left, right: box.right })) }
    })
    expect(seen.over, `sideways at ${width}`).toBeLessThanOrEqual(0)
    expect(seen.high, `header at ${width}`).toBeLessThanOrEqual(72)
    seen.items.forEach((it, i) => expect(it.left, `${it.what} at ${width}`).toBeGreaterThanOrEqual(i ? seen.items[i - 1].right - 1 : 0))
    expect(seen.items.at(-1).right).toBeLessThanOrEqual(width)
    const count = (what) => seen.items.filter((i) => i.what.includes(what)).length
    expect(count('logo'), `logos at ${width}`).toBe(width <= 368 ? 0 : 2)
    expect(count('opt'), `links at ${width}`).toBe(width <= 768 ? 0 : 3)
  }
})

test('a phone gets to the point sooner, and More opens by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const screens = (q) => page.locator(q).first().evaluate((el) => (el.getBoundingClientRect().top + scrollY) / innerHeight)
  expect(await screens('#work .piece')).toBeLessThan(3)
  expect(await screens('#contact')).toBeLessThan(7.5)
  const more = page.locator('details').first(), inside = more.locator('p').first()
  await expect(inside).toBeHidden()
  await more.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(inside).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(inside).toBeHidden()
  await expect(page.locator('details')).toHaveCount(7)
})

test('a wide screen shows it all without More', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('details[open]')).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('details[open]')).toHaveCount(7)
  for (const s of await page.locator('summary').all()) await expect(s).toBeHidden()
  for (const p of await page.locator('details p, details dd').all()) await expect(p).toBeVisible()
})

test('the name, the pitch and the prompt fit on the first screen of a laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 680 })
  await page.goto('/')
  const [table, bar, type] = await Promise.all(['#table', '.bar', '#type'].map((q) => page.locator(q).boundingBox()))
  expect(table.y).toBe(bar.y + bar.height)
  expect(type.y + type.height).toBeLessThanOrEqual(680)
})

test('before the scripts are there, Enter sends nothing anywhere', async ({ page }) => {
  let go
  await page.route('**/app/terminal.js', async (r) => { await new Promise((ok) => { go = ok }); await r.continue() })
  await page.goto('/', { waitUntil: 'commit' })
  await page.locator('#cmd').fill('whoami')
  await page.locator('#cmd').press('Enter')
  await page.locator('#n-name').fill('Anna')
  await page.locator('#n-name').press('Enter')
  await page.waitForTimeout(300)
  expect(new URL(page.url()).search).toBe('')
  await expect(page.locator('#cmd')).toHaveValue('whoami')
  go()
  await expect(page.locator('#type button')).toBeEnabled()
  await expect(page.locator('#note .press')).toBeEnabled()
})

for (const file of ['note', 'dom', 'main']) {
  test(`when ${file}.js doesn’t arrive, the page is the one without scripts`, async ({ page }) => {
    await page.route(`**/app/${file}.js`, (r) => r.abort())
    await page.goto('/')
    await expect(page.locator('#note')).toBeHidden()
    await expect(page.locator('#term')).toBeHidden()
    await expect(page.locator('#flip')).toBeHidden()
    await expect(page.locator('footer a[href^=mailto]').first()).toBeVisible()
  })
}
