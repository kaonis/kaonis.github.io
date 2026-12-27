const assert = require('node:assert/strict')
const path = require('node:path')
const { after, before, test } = require('node:test')
const { chromium } = require('playwright')

let browser
before(async () => { browser = await chromium.launch() })
after(() => browser.close())

async function checkVisible(locator) {
  assert.ok(await locator.evaluate(el => el.checkVisibility({ opacityProperty: true }) &&
    el.getBoundingClientRect().height > 0), `${locator} is hidden`)
}

async function tabTo(page, selector) {
  const link = page.locator(selector)
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab')
    if (await link.evaluate(el => el.matches(':focus-visible'))) {
      await checkVisible(link)
      assert.notEqual(await link.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
      return
    }
  }
  assert.fail(`Unable to tab to ${selector}`)
}

async function checkHome(t, width, reducedMotion, javaScriptEnabled) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion, javaScriptEnabled })
  t.after(() => page.close())
  page.setDefaultTimeout(5000)

  // Use local markup and styles/scripts without contacting external services.
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== 'http://portfolio.test') return route.abort()
    return route.fulfill({ path: path.join(__dirname, '..', url.pathname === '/' ? 'index.html' : url.pathname) })
  })
  await page.goto('http://portfolio.test/')
  const animated = javaScriptEnabled && reducedMotion === 'no-preference'
  if (animated) {
    await page.evaluate(() => Promise.all(document.querySelector('.hero')
      .getAnimations({ subtree: true }).map(animation => animation.finished)))
  }
  for (const selector of ['.hero-greeting', 'h1', '.hero-tagline', '.hero-cta', '#about h2', '#contact h2']) {
    const element = page.locator(selector)
    await checkVisible(element)
    if (!animated) assert.equal(await element.evaluate(el => getComputedStyle(el).animationName), 'none')
  }
  await tabTo(page, '.hero-cta a[href="#projects"]')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/#projects')

  // Tab immediately after a fresh load to exercise the entrance delay.
  await page.goto('http://portfolio.test/?contact')
  await tabTo(page, '.hero-cta a[href="#contact"]')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/?contact#contact')
  await tabTo(page, '#contact a[href^="mailto:"]')
}

for (const width of [375, 1280]) {
  for (const reducedMotion of ['reduce', 'no-preference']) {
    for (const javaScriptEnabled of [true, false]) {
      test(`${width}px, ${reducedMotion}, JS ${javaScriptEnabled}`,
        t => checkHome(t, width, reducedMotion, javaScriptEnabled))
    }
  }
}
