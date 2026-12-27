import { gzipSync } from 'node:zlib'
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
