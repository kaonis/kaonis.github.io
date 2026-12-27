import { test as base, expect } from '@playwright/test'

/** Nothing outside this computer is asked, and nothing may go wrong in the console. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const wrong = []
    page.wrong = wrong
    page.on('pageerror', (e) => wrong.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS request did not succeed|ERR_FAILED|blocked by client/i.test(m.text())) wrong.push(m.text()) })
    await page.route((url) => !/^(localhost|127\.0\.0\.1)$/.test(url.hostname) && /^http/.test(url.protocol), (r) => r.abort())
    await use(page)
    expect(wrong, 'errors in the console').toEqual([])
  },
})
export { expect }

export const LINKEDIN = 'https://www.linkedin.com/in/charis-ioannikios-kaonis-47368130'
export const GITHUB = 'https://github.com/kaonis'
