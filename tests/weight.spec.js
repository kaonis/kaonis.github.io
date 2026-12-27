import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import { test, expect } from './help.js'

/** GitHub Pages zips text, scripts and wasm. Pictures, fonts and the throws are sent as they are. */
const ZIPPED = /\.(html|css|js|svg|wasm|json|txt)$|\/$/
for (const [w, h, most] of [[1440, 900, 1200], [390, 844, 900]]) {
  test(`it is light at ${w} wide`, async ({ page }) => {
    const files = new Map()
    page.on('response', (r) => {
      const u = new URL(r.url())
      if (u.hostname === 'localhost' && r.ok()) files.set(u.pathname, r.body().then((b) => (ZIPPED.test(u.pathname) ? gzipSync(b, { level: 6 }).length : b.length)).catch(() => 0))
    })
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
    await expect(page.locator('html')).toHaveClass(/blocks/)
    await page.waitForTimeout(4000)
    const sizes = Object.fromEntries(await Promise.all([...files].map(async ([f, n]) => [f, Math.round((await n) / 102.4) / 10])))
    const all = Object.values(sizes).reduce((a, b) => a + b, 0)
    const first = Object.entries(sizes).filter(([f]) => /^\/$|style\.css|latin\.woff2|mono\.woff2|table-dark\.webp|table-dark-small\.webp|\/app\/(?!blocks)[a-z]+\.js|site\.js/.test(f)).reduce((a, [, n]) => a + n, 0)
    console.log(w, 'all', Math.round(all), 'KB, first screen', Math.round(first), 'KB', JSON.stringify(sizes))
    expect(all).toBeLessThanOrEqual(most)
    expect(first).toBeLessThanOrEqual(200)
  })
}

test('without a graphics card the page shows pictures and stays quick', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can be told to draw 3D without the graphics card')
  test.slow()
  // Google's crawler and many virtual desktops are like this. The blocks froze the whole page there.
  const slow = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await slow.newPage({ viewport: { width: 412, height: 915 } })
    await page.goto('http://localhost:4632/', { waitUntil: 'commit' })
    await page.waitForLoadState('load', { timeout: 20_000 })
    await page.waitForTimeout(1500)
    expect(await page.locator('iframe').count()).toBe(0)
    await expect(page.getByRole('img', { name: 'spelling HARRY KAONIS' }).first()).toBeVisible()
    await page.locator('#flip').click({ timeout: 10_000 })
    await expect(page.locator('#flip')).toHaveText(/Fix/, { timeout: 15_000 })
  } finally { await slow.close() }
})

test('a first visit never stops to wait for the graphics card', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium tells whether a program is ready')
  await page.addInitScript((n) => {
    const G = WebGL2RenderingContext.prototype, { createShader, shaderSource, attachShader, getProgramInfoLog } = G, kinds = new WeakMap(), names = new WeakMap()
    if (window === top) window.waited = []
    G.createShader = function (kind) { const s = createShader.call(this, kind); kinds.set(s, kind); return s }
    // Shaders nobody has seen before. Otherwise the system still has them from the last test.
    G.shaderSource = function (s, text) {
      names.set(s, (window === top ? 'page: ' : 'Rigged: ') + text.match(/SHADER_(?:TYPE|NAME) \w+/g)?.join(' '))
      const end = text.lastIndexOf('}'), odd = kinds.get(s) === this.FRAGMENT_SHADER ? `if (gl_FragCoord.x < -${n}.5) discard;` : `if (gl_Position.x == ${n}.5) gl_Position.x = 0.0;`
      return shaderSource.call(this, s, text.slice(0, end) + odd + text.slice(end))
    }
    G.attachShader = function (p, s) { names.set(p, names.get(s)); return attachShader.call(this, p, s) }
    G.getProgramInfoLog = function (p) {
      if (!this.getProgramParameter(p, this.getExtension('KHR_parallel_shader_compile').COMPLETION_STATUS_KHR)) top.waited.push(names.get(p))
      return getProgramInfoLog.call(this, p)
    }
  }, 1e4 + Math.floor(Math.random() * 1e6))
  await page.goto('/')
  await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
  for (const name of ['goev', 'genesis', 'mip', 'rigged']) { await page.locator(`[data-blocks=${name}]`).scrollIntoViewIfNeeded(); await page.waitForTimeout(500) }
  expect(await page.evaluate(() => window.waited)).toEqual([])
})
