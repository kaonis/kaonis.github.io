import { test, expect } from '@playwright/test'

test('Genesis measures only the explicit arrival, first play and project link', async ({ page }) => {
  await page.addInitScript(() => {
    window.counts = []
    Object.defineProperty(window, 'kt', { value: (...args) => window.counts.push(args) })
  })
  await page.goto('/genesis/#unrelated')
  expect(await page.evaluate(() => window.counts)).toEqual([])
  await page.goto('/genesis/?ignored#' + 'from-game')
  await page.locator('video').evaluate(video => {
    for(let i=0;i<2;i++)video.dispatchEvent(new Event('playing'))
  })
  expect(await page.evaluate(() => window.counts)).toEqual([['click','genesis-arrival'],['click','genesis-film']])
  await expect(page.locator('[data-track="genesis-projects"]')).toHaveCount(2)
  await expect(page.getByRole('link',{name:/other work/})).toHaveAttribute('href','/#genesis')
})

test('captioned clips are separate from the page load', async ({ page, request }) => {
  const clips = []
  page.on('request', req => { if (req.url().includes('/clips/')) clips.push(req.url()) })
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/genesis/')
  await page.getByText('Three short gameplay clips').click()
  expect(clips).toEqual([])
  await expect(page.locator('.short-films a')).toHaveCount(3)
  for (const link of await page.locator('.short-films a').all()) {
    const res = await request.head(await link.evaluate(a => a.href))
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toBe('video/mp4')
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
