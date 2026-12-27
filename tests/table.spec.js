import { test, expect } from './help.js'

const dark = (page) => page.evaluate(() => document.documentElement.classList.contains('dark'))
const ready = (page) => expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
const landed = (page) => page.evaluate(() => document.querySelector('#table iframe').contentWindow.rigged.debug.game.landed)
const asked = (page) => { const got = []; page.on('request', (r) => got.push(new URL(r.url()).pathname)); return got }
const watchSound = (page) => page.addInitScript(() => { window.made = 0; for (const n of ['AudioContext', 'webkitAudioContext']) if (window[n]) window[n] = new Proxy(window[n], { construct: (...a) => { try { top.made++ } catch {} return Reflect.construct(...a) } }) })
const without3D = (page) => page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : was.call(this, kind, ...more) } })

test('it is dark at first, also when the system is light, and the choice is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  expect(await dark(page)).toBe(true)
  const lamp = page.getByRole('button', { name: 'Dark mode' })
  await expect(lamp).toHaveAttribute('aria-pressed', 'true')
  await lamp.click()
  expect(await dark(page)).toBe(false)
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#101f66')
  await page.reload()
  expect(await dark(page)).toBe(false)
  await expect(page.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'false')
})

test('the table is never empty, and the name lands without the engine', async ({ page }) => {
  const got = asked(page)
  await page.addInitScript(() => {
    if (top !== window) return
    window.empty = 0
    const look = () => {
      const table = document.querySelector('#table')
      if (table) {
        const frame = table.querySelector('iframe'), pictures = [...table.querySelectorAll('img')].some((i) => i.offsetHeight)
        if (!pictures && !(frame && +getComputedStyle(frame).opacity > 0.02) && !table.classList.contains('on')) window.empty++
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await page.goto('/')
  await ready(page)
  await expect.poll(() => landed(page), { timeout: 15_000 }).toBe('HARRY KAONIS')
  expect(await page.evaluate(() => window.empty)).toBe(0)
  expect(got.filter((f) => /hops\.pack|\.wasm/.test(f))).toEqual([])
  await expect(page.locator('#drag')).toHaveClass(/ready/)
})

for (const [why, prepare] of Object.entries({
  'reduced motion': (page) => page.emulateMedia({ reducedMotion: 'reduce' }),
  'data saver': (page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }), configurable: true })),
  'no 3D': without3D,
})) {
  test(`with ${why} the picture stays and there is no sound button`, async ({ page }) => {
    const got = asked(page)
    await prepare(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    expect(got.filter((f) => f.startsWith('/rigged/'))).toEqual([])
    await expect(page.locator('#ears')).toBeHidden()
    await expect(page.locator('#table img:visible')).toHaveCount(1)
    await expect(page.locator('#table img:visible')).toHaveAttribute('alt', /HARRY KAONIS/)
  })
}

test('a damaged throw leaves the picture', async ({ page }) => {
  await page.route('**/opening.throw', (r) => r.fulfill({ body: 'nonsense' }))
  await page.goto('/')
  await expect(page.locator('#ears')).toBeHidden({ timeout: 15_000 })
  await expect(page.locator('#table img:visible')).toHaveCount(1)
  await expect(page.locator('#table iframe')).toHaveCount(0)
  page.wrong.length = 0
})

test('nothing makes sound before the button, and it is remembered', async ({ page }) => {
  await watchSound(page)
  await page.goto('/')
  await ready(page)
  const ears = page.getByRole('button', { name: 'Sound' }), made = () => page.evaluate(() => window.made)
  await expect(ears).toHaveAttribute('aria-pressed', 'false')
  await page.mouse.click(300, 700)
  expect(await made()).toBe(0)
  await ears.click()
  await expect(ears).toHaveAttribute('aria-pressed', 'true')
  expect(await made()).toBe(1)
  await page.reload()
  await ready(page)
  await expect(ears).toHaveAttribute('aria-pressed', 'true')
  expect(await made()).toBe(0)
  await page.keyboard.press('Shift')
  await expect.poll(made).toBe(1)
  await ears.click()
  await expect(ears).toHaveAttribute('aria-pressed', 'false')
})

test('it works when nothing can be stored', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError') } }))
  await page.goto('/')
  await ready(page)
  await page.locator('#lamp').click()
  expect(await dark(page)).toBe(false)
  await page.locator('#ears').click()
  await expect(page.locator('#ears')).toHaveAttribute('aria-pressed', 'true')
})

test('the light sits on the mouse, also in the corners', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  await expect.poll(() => landed(page), { timeout: 15_000 }).toBeTruthy()
  const box = await page.locator('#table').boundingBox()
  for (const [x, y] of [[12, box.y + 8], [1268, box.y + 8], [12, box.y + box.height - 8], [1268, box.y + box.height - 8]]) {
    await page.mouse.move(x, y, { steps: 5 })
    await page.waitForTimeout(1500)
    const at = await page.evaluate(() => {
      const hero = document.querySelector('.hero'), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), n = (k) => parseFloat(hero.style.getPropertyValue(k))
      return [innerWidth / 2 + n('--glow-x'), hero.getBoundingClientRect().top + Math.min(13.5 * rem, 0.3 * innerWidth) + n('--glow-y')]
    })
    expect(Math.abs(at[0] - x), `x at ${x}`).toBeLessThanOrEqual(1)
    expect(Math.abs(at[1] - y), `y at ${y}`).toBeLessThanOrEqual(1)
  }
})

test.describe('with a finger', () => {
  test.use({ hasTouch: true })
  test('the light stays in its place', async ({ page }) => {
    await page.goto('/')
    await ready(page)
    await page.touchscreen.tap(200, 200)
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => parseFloat(document.querySelector('.hero').style.getPropertyValue('--glow-x')) || 0)).toBe(0)
  })
})
