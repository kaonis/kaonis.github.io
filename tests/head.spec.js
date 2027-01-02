import { createHash } from 'node:crypto'
import { test, expect, LINKEDIN, GITHUB } from './help.js'

const meta = (page, name) => page.locator(`meta[name="${name}"], meta[property="${name}"]`).getAttribute('content')

test('search engines and link previews get the right story', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Harry Kaonis | Senior Full-Stack Engineer in Athens')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://harry.kaonis.com/')
  await expect(page.locator('meta[name=robots]')).toHaveCount(0)
  for (const n of ['description', 'og:description', 'twitter:description']) {
    const d = await meta(page, n)
    expect(d.length).toBeLessThanOrEqual(160)
    for (const word of ['Harry Kaonis', 'React', 'Athens', 'remote']) expect(d).toContain(word)
  }
  expect(await meta(page, 'og:url')).toBe('https://harry.kaonis.com/')
  expect(await meta(page, 'twitter:card')).toBe('summary_large_image')
  for (const n of ['og:image', 'twitter:image']) {
    const size = await page.evaluate((src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = no; i.src = src }), new URL(await meta(page, n)).pathname)
    expect(size).toEqual([1200, 630])
  }
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'], of = (type) => graph.find((g) => g['@type'] === type)
  expect(of('Person').name).toBe('Harry Kaonis')
  expect(of('ProfilePage').mainEntity['@id']).toBe(of('Person')['@id'])
  expect(of('Person').mainEntityOfPage['@id']).toBe(of('ProfilePage')['@id'])
  expect(of('ProfilePage').mentions['@id']).toBe(of('ItemList')['@id'])
  expect(of('Person').jobTitle).toBe('Senior Full-Stack Engineer')
  expect(of('Person').sameAs).toEqual(expect.arrayContaining([LINKEDIN, GITHUB]))
  expect(of('ItemList').itemListElement).toHaveLength(4)
})

test('no start date anywhere', async ({ request }) => {
  expect(await (await request.get('/')).text()).not.toMatch(/2027/)
})

test('my name is there in words, not only in blocks', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('main h1')).toHaveText('Harry Kaonis')
  await expect(page.locator('.role')).toHaveText('Senior full-stack engineer in Athens, Greece')
  await expect(page.locator('#aka')).toContainText('I go by Harry Kaonis.')
})

test('people who only know Charis find Harry', async ({ page, request }) => {
  await page.goto('/')
  for (const name of ['Charis Ioannikios Kaonis', 'Charis Kaonis', 'Χάρης Καώνης']) await expect(page.locator('#contact')).toContainText(name)
  await expect(page.locator('#aka')).toBeVisible()
  await expect(page.locator('#aka [lang=el]')).toHaveText('Χάρης Καώνης')
  expect(await meta(page, 'description')).toContain('Charis Kaonis')
  for (const path of ['/', '/ai-agent-sprint/', '/genesis/']) {
    await page.goto(path)
    const text = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('')
    expect(text, path).toMatch(/"alternateName": ?\["Charis Ioannikios Kaonis", ?"Charis Kaonis", ?"Χάρης Καώνης"\]/)
    JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent())
  }
  expect(await (await request.get('/sitemap.xml')).text()).toContain('https://harry.kaonis.com/Harry_Kaonis_CV.pdf')
})

for (const [anchor, q] of [['genesis', '.genesis'], ['about', '#experience'], ['projects', '#work'], ['experience', '#experience'], ['work', '#work'], ['contact', '#contact']]) {
  test(`#${anchor} still goes somewhere sensible`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/#${anchor}`)
    await expect.poll(() => page.locator(q).evaluate((el) => { const t = el.getBoundingClientRect().top; return t > -10 && t < innerHeight * 0.6 })).toBe(true)
  })
}

test('it only asks others for statistics', async ({ page }) => {
  const others = new Set()
  page.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.hostname !== 'localhost') others.add(u.host) })
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  expect([...others]).toEqual(['static.cloudflareinsights.com'])
  await page.locator('#n-name').focus()
  await expect.poll(() => [...others]).toContain('challenges.cloudflare.com')
})

test('every link inside the site answers', async ({ page, request }) => {
  const seen = new Map()
  for (const path of ['/', '/ai-agent-sprint/', '/genesis/', '/404.html']) {
    await page.goto(path)
    for (const href of await page.locator('a[href], link[href], img[src], script[src], video[poster], source[src]').evaluateAll((all) => all.flatMap((a) => [a.href, a.src, a.poster]).filter((h) => h && typeof h === 'string'))) {
      const u = new URL(href)
      if (!/^http/.test(u.protocol) || !['localhost', 'harry.kaonis.com'].includes(u.hostname) || /\/cdn-cgi\//.test(u.pathname)) continue
      seen.set(u.pathname, (seen.get(u.pathname) ?? new Set()).add(decodeURIComponent(u.hash.slice(1))))
    }
  }
  for (const [path, anchors] of seen) {
    const r = await request.get(path)
    expect(r.status(), path).toBe(200)
    const body = /html/.test(r.headers()['content-type']) ? await r.text() : ''
    for (const a of anchors) if (a && body) expect(body, `${path}#${a}`).toContain(`id="${a}"`)
  }
  expect(seen.size).toBeGreaterThan(15)
})

test('clicks are counted once each, by name, and never with what somebody typed', async ({ page }) => {
  const sent = []
  await page.addInitScript(() => {
    const original = window.fetch
    window.fetch = (url, init) => {
      if (!String(url).startsWith('https://stats.kaonis.com/')) return original(url, init)
      window.tell(String(url), init.body)
      return Promise.resolve(new Response())
    }
  })
  await page.exposeFunction('tell', (url, body) => sent.push([url, JSON.parse(body)]))
  // The counter only runs on the real address, so this page pretends to be it.
  await page.route('**/assets/site.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replaceAll('location.hostname', '"harry.kaonis.com"').replace('location.origin', '"https://harry.kaonis.com"') }) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault() }))
  for (const l of await page.locator('a[data-event=cv]').all()) await l.click()
  await page.locator('footer a[href^=mailto]').first().click()
  await page.locator('.bar a[aria-label=GitHub]').click()
  await page.locator('#viperbar').click()
  await page.locator('#cmd').fill('ls')
  await page.locator('#cmd').press('Enter')
  await page.locator('#log a[href="https://github.com/kaonis/viperbar"]').click()
  await page.locator('#cmd').fill('cv')
  await page.locator('#cmd').press('Enter')
  await page.locator('#log a[data-event=cv]').click()
  await page.locator('#flip').click()
  await page.locator('#cmd').fill('Secretname')
  await page.locator('#cmd').press('Enter')
  await page.locator('#n-name').fill('Secretname')
  expect(sent.some(([url, m]) => url.endsWith('?op=aggregate-v2') && m.n === 'project_opened' && m.l === 'viperbar')).toBe(true)
  expect(sent.filter(([url]) => !url.includes('?')).map(([url, m]) => `${url} ${m.n} ${m.l}`.replace('https://stats.kaonis.com/e ', ''))).toEqual(['view ', 'cv hero', 'cv contact', 'email contact', 'outbound github.com', 'outbound viperbar', 'outbound viperbar', 'cv terminal', 'play broke', 'form opened'])
  expect(JSON.stringify(sent)).not.toContain('Secretname')
})

// Other places show these pictures from here: my GitHub profile, and MIP's deploy, which stops if its own is missing or changed.
test('pictures that other sites borrow are still here', async ({ request }) => {
  for (const file of ['goev.webp', 'ilioupoli.webp', 'mip.webp', 'rigged.webp', 'shortlist.svg']) expect((await request.get(`/assets/projects/${file}`)).status(), file).toBe(200)
  const mip = await (await request.get('/assets/projects/mip.webp')).body()
  expect(createHash('sha256').update(mip).digest('hex')).toBe('29d5a9cbd63fb905da901decdd1bae8d279cf453adeb2cfd7656b15c6d5b546e')
})

test('the sitemap and the public pages agree without running any scripts', async ({ request }) => {
  const home = 'https://harry.kaonis.com/'
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: ' + home + 'sitemap.xml')
  expect(urls).toEqual(expect.arrayContaining([home, home + 'genesis/', home + 'ai-agent-sprint/']))
  for (const url of urls) {
    expect(new URL(url).origin).toBe(new URL(home).origin)
    const page = await request.get(new URL(url).pathname, { maxRedirects: 0 })
    expect(page.status(), url).toBe(200)
    expect(page.headers()['x-robots-tag'] || '').not.toMatch(/noindex/i)
    if (!page.headers()['content-type'].includes('text/html')) continue
    const html = await page.text()
    expect(html, url).toContain('<link rel="canonical" href="' + url + '">')
    expect(html, url).not.toMatch(/<meta[^>]*noindex/i)
    if (url === home) expect(html).toContain('<h1>Harry Kaonis</h1>')
    else expect(html, url).toMatch(/<a href="(?:\/|https:\/\/harry\.kaonis\.com\/)"[^>]*>[^\n]*Harry Kaonis<\/a>/)
  }
})
