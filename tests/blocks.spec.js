import { test, expect } from './help.js'

const ORDER = ['goev', 'genesis', 'mip', 'rigged', 'mug']
const state = (page) => page.evaluate(() => window.site.blocks?.state)
const started = (page) => expect.poll(() => state(page), { timeout: 15_000 }).toBeTruthy()
/** Puts the middle of a project's picture in the middle of the screen. */
const goTo = (page, name) => page.evaluate((n) => { const b = document.querySelector(`[data-blocks=${n}]`).getBoundingClientRect(); scrollTo({ top: scrollY + b.top + b.height / 2 - innerHeight / 2, behavior: 'instant' }) }, name)
const piece = async (page, name) => { const [, most, rest, fallen, seen] = (await state(page)).pieces.find((p) => p[0] === name); return { most, rest, fallen, seen } }

for (const [w, h] of [[1280, 800], [390, 844]]) {
  test(`no project is ever empty at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    // Approach the work section without bringing the first project on screen.
    await page.locator('#work').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top - innerHeight - 200, behavior: 'instant' }))
    await started(page)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    // Scrolling on a real page: a step in every frame.
    const worst = await page.evaluate(async () => {
      const worst = {}
      for (let y = 0; y < document.body.scrollHeight - innerHeight; y += 30) {
        scrollTo({ top: y, behavior: 'instant' })
        await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame)
        for (const [name, most, , , seen] of window.site.blocks.state.pieces) {
          const b = document.querySelector(`[data-blocks=${name}]`).getBoundingClientRect(), middle = b.top + b.height / 2
          if (middle > 0 && middle < innerHeight) worst[name] = Math.min(worst[name] ?? 1, seen ? most : 0)
        }
      }
      return worst
    })
    expect(Object.keys(worst)).toEqual(ORDER)
    for (const name of ORDER) expect(worst[name], name).toBeGreaterThanOrEqual(0.6)
  })
}

test('jumping to a project, or loading the page there, finds it built', async ({ page }) => {
  await page.goto('/#genesis')
  await started(page)
  await expect.poll(async () => (await piece(page, 'genesis')).rest).toBe(1)
  await goTo(page, 'rigged')
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  expect((await piece(page, 'rigged')).most).toBeGreaterThanOrEqual(0.6)
  expect((await piece(page, 'rigged')).seen).toBe(true)
})

test('blocks come home after a push, the ball swings, and then the drawing rests', async ({ page, browserName }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await goTo(page, 'goev')
  await started(page)
  await expect.poll(async () => (await piece(page, 'goev')).rest, { timeout: 10_000 }).toBe(1)
  const sweep = async (name, high) => {
    const b = await page.locator(`[data-blocks=${name}]`).boundingBox()
    await page.mouse.move(b.x + 20, b.y + b.height * high)
    await page.mouse.move(b.x + b.width - 20, b.y + b.height * high, { steps: 12 })
  }
  await sweep('goev', 0.65)
  await expect.poll(async () => (await state(page)).poked[0]).toBeGreaterThan(5)
  await expect.poll(async () => (await state(page)).poked[0], { timeout: 8000 }).toBe(0)
  await goTo(page, 'rigged')
  await expect.poll(async () => (await piece(page, 'rigged')).rest, { timeout: 10_000 }).toBe(1)
  await sweep('rigged', 0.28)
  await expect.poll(async () => Math.abs((await state(page)).tip)).toBeGreaterThan(0.05)
  await page.mouse.move(5, 5)
  await expect.poll(async () => (await state(page)).tip, { timeout: 14_000 }).toBe(0)
  await expect.poll(async () => (await state(page)).running, { timeout: 10_000 }).toBe(false)
})

const asked = (page) => { const got = []; page.on('request', (r) => got.push(new URL(r.url()).pathname)); return got }
test('project 3D loads once, only when in reach, even on a jump to contact', async ({ page }) => {
  const got = asked(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
  expect(got).not.toContain('/app/blocks.js')
  await page.locator('#contact').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
  await started(page)
  await goTo(page, 'goev')
  await expect.poll(async () => (await piece(page, 'goev')).seen).toBe(true)
  expect(got.filter((path) => path === '/app/blocks.js')).toHaveLength(1)
})

const whole = async (page) => {
  await page.locator('#genesis').scrollIntoViewIfNeeded()
  await expect(page.locator('html')).not.toHaveClass(/blocks/)
  expect(await page.locator('#genesis .win img').evaluate((el) => getComputedStyle(el.parentElement).display !== 'none' && el.offsetHeight)).toBeGreaterThan(200)
}

test('with reduced motion the pictures stay whole', async ({ page }) => {
  const got = asked(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'networkidle' })
  await whole(page)
  expect(got).not.toContain('/app/blocks.js')
})

test('with data saver too', async ({ page }) => {
  const got = asked(page)
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }), configurable: true }))
  await page.goto('/', { waitUntil: 'networkidle' })
  await whole(page)
  expect(got).not.toContain('/app/blocks.js')
})

test('and without 3D', async ({ page }) => {
  const got = asked(page)
  await page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : was.call(this, kind, ...more) } })
  await page.goto('/', { waitUntil: 'networkidle' })
  await whole(page)
  expect(got).not.toContain('/app/blocks.js')
})
