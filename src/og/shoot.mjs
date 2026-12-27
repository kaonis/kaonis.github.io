// Takes the picture for link previews: `npm run og`, while `node tests/serve.mjs` runs.
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto('http://localhost:4632/src/og/home.html')
await page.waitForFunction(() => document.title === 'done')
await page.waitForTimeout(800)
await page.screenshot({ path: new URL('../../assets/og/home.png', import.meta.url).pathname })
await browser.close()
