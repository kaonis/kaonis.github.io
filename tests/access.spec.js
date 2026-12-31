import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './help.js'

const problems = async (page) => (await new AxeBuilder({ page }).exclude('#table iframe').analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).slice(0, 4).join(' | ')}`)

for (const mode of ['dark', 'light']) {
  test(`axe finds nothing in ${mode}, whole or broken, on a desk or a phone`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript((m) => localStorage.setItem('mode', m), mode)
    for (const [width, height] of [[1280, 800], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      for (const text of ['help', 'Maria']) { await page.locator('#cmd').fill(text); await page.locator('#cmd').press('Enter') }
      await page.locator('#note .press').click()
      expect(await problems(page), `whole at ${width}`).toEqual([])
      await page.locator('#flip').click()
      expect(await problems(page), `broken at ${width}`).toEqual([])
    }
  })
}

test('everything can be reached with the keyboard, in order, and you can see where you are', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const total = await page.evaluate(() => [...document.querySelectorAll('a[href],button,input,textarea,summary,[tabindex="0"]')].filter((el) => el.tabIndex >= 0 && el.checkVisibility()).length)
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab' // Safari walks over links only with Alt
  const seen = []
  for (let i = 0; i < total; i++) {
    await page.keyboard.press(tab)
    seen.push(await page.evaluate(() => {
      const el = document.activeElement, s = getComputedStyle(el), b = el.getBoundingClientRect()
      const near = el.closest('.field') ? getComputedStyle(el.closest('.type') ?? el) : s
      return { what: el.id || el.textContent.trim().slice(0, 30) || el.tagName, mark: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 || near.outlineStyle !== 'none' || el.id === 'cmd', inside: b.bottom > 0 && b.top < innerHeight, hidden: !!document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, b.left + b.width / 2)), Math.min(innerHeight - 2, Math.max(1, b.top + Math.min(b.height / 2, 20))))?.closest('.bar') && !el.closest('.bar') }
    }))
  }
  expect(new Set(seen.map((s, i) => s.what + i)).size).toBe(total)
  expect(seen.filter((s) => !s.mark || !s.inside || s.hidden)).toEqual([])
})

test('at 200% zoom nothing is cut off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 640, height: 400 })
  await page.goto('/')
  for (const broken of [false, true]) {
    if (broken) await page.locator('#flip').click()
    const cut = await page.evaluate(() => {
      const out = []
      if (document.documentElement.scrollWidth > innerWidth) out.push(`page ${document.documentElement.scrollWidth}`)
      for (const el of document.querySelectorAll('h1,h2,h3,p,a,button,li,label,dt,dd')) {
        if (!el.checkVisibility() || el.closest('.unseen,.win,.log')) continue
        const b = el.getBoundingClientRect()
        if (b.right > innerWidth + 1 || b.left < -1) out.push(el.textContent.trim().slice(0, 30))
      }
      return out
    })
    expect(cut).toEqual([])
  }
})

test('under the brightest light the words stay readable', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
  const low = []
  for (const q of ['.role', 'h1', '#line', '.facts']) {
    const b = await page.locator(q).boundingBox()
    await page.mouse.move(b.x + Math.min(200, b.width / 2), b.y + b.height / 2, { steps: 4 })
    await page.waitForTimeout(1500)
    // The brightest spot of the ground next to the letters, against the colour of the letters.
    const shot = await page.screenshot({ clip: b }), color = await page.locator(q).evaluate((el) => getComputedStyle(el).color.match(/[\d.]+/g).slice(0, 3).map(Number))
    const ratio = await page.evaluate(async ([src, ink]) => {
      const i = new Image(); i.src = src; await i.decode()
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height
      const g = c.getContext('2d'); g.drawImage(i, 0, 0)
      const lum = (r, gg, bb) => [r, gg, bb].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }).reduce((a, v, k) => a + v * [0.2126, 0.7152, 0.0722][k], 0)
      const d = g.getImageData(0, 0, c.width, c.height).data, count = new Map()
      for (let k = 0; k < d.length; k += 4) { const l = Math.round(lum(d[k], d[k + 1], d[k + 2]) * 400) / 400; count.set(l, (count.get(l) ?? 0) + 1) }
      const ground = Math.max(...[...count].filter(([l, n]) => l < 0.35 && n > d.length / 4 / 100).map(([l]) => l))
      return (lum(...ink) + 0.05) / (ground + 0.05)
    }, [`data:image/png;base64,${shot.toString('base64')}`, color])
    if (ratio < 4.5) low.push(`${q} ${ratio.toFixed(2)}`)
  }
  expect(low).toEqual([])
})
