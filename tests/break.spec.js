import { test, expect } from './help.js'

const game = (page, what) => page.evaluate((w) => { const g = document.querySelector('#table iframe').contentWindow.rigged.debug.game; return g[w] }, what)
const open = async (page, path = '/') => {
  await page.addInitScript(() => { if (top === window) { window.counted = []; Object.defineProperty(window, 'kt', { value: (...a) => window.counted.push(a.join(' ')) }) } })
  await page.goto(path)
  await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
}
const standing = (page, name = 'HARRY KAONIS') => expect.poll(() => game(page, 'landed'), { timeout: 20_000 }).toBe(name)
const button = (page) => page.locator('#flip')
/** With the mouse itself: Playwright's own click would scroll the page first. */
const press = async (page, clickCount = 1) => { const b = await button(page).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount }) }
const broken = (page) => expect.poll(() => page.evaluate(() => window.site.now.broken && !window.site.now.busy), { timeout: 20_000 }).toBe(true)
const whole = (page) => expect.poll(() => page.evaluate(() => !window.site.now.broken && !window.site.now.busy), { timeout: 20_000 }).toBe(true)
/** Everything the page says, without what changes by itself. */
const words = (page) => page.evaluate(() => ['.pitch', '#experience', '#work', 'footer h2', '.small'].map((q) => document.querySelector(q).textContent.replace(/\s+/g, ' ')).join('\n'))

test('it breaks, says so, and is mended to exactly what it was', async ({ page }) => {
  await open(page)
  await standing(page)
  const before = await words(page)
  await expect(button(page)).toHaveAccessibleName('Break this page')
  await press(page)
  await broken(page)
  await expect(button(page)).toHaveAccessibleName('Fix this page')
  await expect(page.locator('#say')).toHaveText('The page is broken. It now says what went wrong in each project.')
  await expect(page.locator('h1')).toHaveText('Harry Kaonis')
  await expect(page.locator('#line')).toHaveText('I break things at night and fix them by morning.')
  await expect(page.locator('.goev .broke')).toContainText('On launch night the charger map had no chargers on it')
  await expect.poll(() => game(page, 'fallen'), { timeout: 10_000 }).toBe(true)
  await press(page)
  await whole(page)
  expect(await words(page)).toBe(before)
  await expect(button(page)).toHaveAccessibleName('Break this page')
  await expect(page.locator('#say')).toHaveText('The page is fixed.')
  await standing(page)
  expect(await page.evaluate(() => ({ marks: CSS.highlights.get('gone').size, rest: document.documentElement.className, style: document.documentElement.getAttribute('style') || '' }))).toEqual({ marks: 0, rest: 'dark with-mug', style: '' })
  expect(await page.evaluate(() => window.counted)).toEqual(['play broke'])
})

test('two quick presses during the opening give one break, and the name falls after it has landed', async ({ page }) => {
  await open(page)
  await press(page, 2)
  await broken(page)
  await expect.poll(() => game(page, 'fallen'), { timeout: 15_000 }).toBe(true)
  expect(await page.evaluate(() => window.counted)).toEqual(['play broke'])
})

test('broken before the blocks are there, the name falls too', async ({ page }) => {
  await page.route('**/opening.throw', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue() })
  await page.goto('/')
  await press(page)
  await broken(page)
  await expect.poll(() => game(page, 'fallen').catch(() => false), { timeout: 20_000 }).toBe(true)
})

test('wherever it breaks, what you were looking at stays there', async ({ page }) => {
  test.setTimeout(90_000)
  await open(page)
  await standing(page)
  for (const q of ['.genesis', '.rigged', 'footer']) {
    await page.locator(q).evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 100, behavior: 'instant' }))
    const top = () => page.locator(q).evaluate((el) => Math.round(el.getBoundingClientRect().top))
    const was = await top(), most = await page.evaluate(() => scrollY + 1 >= document.documentElement.scrollHeight - innerHeight)
    await press(page)
    await broken(page)
    if (!most) expect(Math.abs((await top()) - was), q).toBeLessThanOrEqual(2)
    await press(page)
    await whole(page)
    await expect(page.locator(q)).toBeInViewport()
  }
})

test('a tab that was hidden halfway ends up broken or whole, never in between', async ({ page }) => {
  await page.addInitScript(() => {
    if (top !== window) return
    const real = window.requestAnimationFrame.bind(window), queue = []
    window.asleep = false
    window.requestAnimationFrame = (f) => (window.asleep ? queue.push(f) : real(f))
    window.wakeUp = () => { window.asleep = false; for (const f of queue.splice(0)) real(f) }
  })
  await open(page)
  await standing(page)
  await press(page)
  await page.waitForTimeout(500)
  await page.evaluate(() => { window.asleep = true })
  await page.waitForTimeout(5000)
  await page.evaluate(() => window.wakeUp())
  await broken(page)
  await expect(page.locator('h1')).toHaveText('Harry Kaonis')
  await expect(page.locator('#line')).toHaveText('I break things at night and fix them by morning.')
  await expect(page.locator('html')).not.toHaveClass(/smashing|turning/)
  await expect.poll(() => game(page, 'fallen')).toBe(true)
})

test('on a phone, what was open stays open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await standing(page)
  await page.locator('details').first().evaluate((d) => { d.open = true })
  await press(page)
  await broken(page)
  await press(page)
  await whole(page)
  await expect(page.locator('details[open]')).toHaveCount(1)
})

test('with reduced motion both switch at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await press(page)
  expect(await page.evaluate(() => window.site.now)).toEqual({ broken: true, busy: false })
  await expect(page.locator('h1')).toHaveText('Harry Kaonis')
  await expect(page.locator('#line')).toHaveText('I break things at night and fix them by morning.')
  await expect(page.locator('#table img:visible')).toHaveAttribute('src', /table-dark-broken/)
  await press(page)
  await expect(page.locator('#table img:visible')).toHaveAttribute('src', /table-dark\.webp/)
})

test('a visitor’s own name falls, and comes back', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page)
  await standing(page)
  await page.evaluate(() => window.site.table.throwName('Maria'))
  await standing(page, 'MARIA')
  await press(page)
  await broken(page)
  await expect.poll(() => game(page, 'fallen'), { timeout: 10_000 }).toBe(true)
  await press(page)
  await whole(page)
  await standing(page, 'MARIA')
})

test('if something goes wrong halfway, the page still ends broken and can be scrolled', async ({ page }) => {
  await open(page)
  await standing(page)
  await page.evaluate(() => { CanvasRenderingContext2D.prototype.fillText = () => { throw new Error('test') } })
  await press(page)
  await broken(page)
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('html')).not.toHaveClass(/smashing|turning/)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  page.wrong.length = 0
})

test('with reduced motion what you were looking at stays there too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.rigged').evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 88, behavior: 'instant' }))
  const top = () => page.locator('.rigged').evaluate((el) => el.getBoundingClientRect().top), was = await top()
  await press(page)
  await broken(page)
  expect(Math.abs((await top()) - was)).toBeLessThanOrEqual(2)
  await press(page)
  expect(Math.abs((await top()) - was)).toBeLessThanOrEqual(2)
})
