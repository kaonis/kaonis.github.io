# kaonis.github.io

Source of [harry.kaonis.com](https://harry.kaonis.com), served by GitHub Pages from `master`
(`CNAME`). Plain HTML, no build step.

- `index.html`: home page. `ai-agent-sprint/index.html`: the AI Agent Sprint offer.
- [Genesis](https://harry.kaonis.com/genesis/) pairs a browser recording with a technical case study.
  Both pages use the same MP4, poster and player in `genesis/`. Keep the film duration in
  `film.js` and the VideoObject metadata in sync if you replace the footage.
- SEO: canonical links, Open Graph and Twitter cards (`assets/og/*.png`), JSON-LD (Person, WebSite,
  Service with price range, FAQPage, BreadcrumbList), `robots.txt`, `sitemap.xml`, `404.html`.
  Update `lastmod` in `sitemap.xml` when a page changes.
- Search engines: Google Search Console domain property `sc-domain:kaonis.com` (verified by DNS TXT).
  `.github/workflows/indexnow.yml` pings IndexNow (Bing, Yandex and others) on every push that
  touches a page; its key file is `706f4da6ee22f069458da9228918ee15.txt`.
- Analytics: Cloudflare Web Analytics beacon (cookieless) plus `assets/site.js`, which sends
  anonymous events (page view, email click, scope pick, outbound link) to `stats.kaonis.com/e`.
  Only daily totals are kept; no cookies, visitor id or IP.
  Add `data-track="name"` to a link to count clicks on it.
- Dashboard: https://stats.kaonis.com (Cloudflare Access). Source in `kaonis/infra`,
  `projects/infra/cloudflare/workers/stats/`.

To regenerate a share image, render a 1200x630 HTML card with headless Chrome:
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --window-size=1200,630 --screenshot=out.png card.html`

## Home page regression tests

With Node.js 22+ and Playwright installed, run `npx playwright install chromium --only-shell`
once, then `node --test tests/home.cjs`. The tests serve local files through Playwright
and block external requests. No build or web server is required.
