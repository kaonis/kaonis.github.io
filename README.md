# kaonis.github.io

Source of [harry.kaonis.com](https://harry.kaonis.com), served by GitHub Pages from `master`
(`CNAME`). Nothing is built on the server: what's in the repository is what you get.

- `index.html`, `app/`: the home page. Every word is in the HTML. `data-no` holds what an element says
  once a visitor has broken the page. The rest is plain modules, one per part: `table.js` (the name at
  the top), `look.js` (dark, light and the lamp), `sound.js`, `break.js`, `terminal.js`, `note.js` (the
  contact form), `blocks.js` (the projects' blocks). Without scripts, 3D or movement you get pictures.
- `rigged/`: a small build of [Rigged](https://github.com/kaonis/rigged), which throws the name. Don't
  edit it here. `scripts/update-rigged.sh <working copy>` replaces it, and `rigged/VERSION` names the commit.
- `app/blocks.js` is built from `src/blocks/` (three.js): `npm ci`, then `npm run blocks`.
- The form sends to a small Cloudflare Worker (`kaonis/infra`,
  `projects/infra/cloudflare/workers/hello/`). `data-key` on the form is Turnstile's public site key.
  While that's empty, the form opens the visitor's own email app instead.
- `ai-agent-sprint/index.html`: the AI Agent Sprint offer.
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
  anonymous events (page view, email click, CV, scope pick, outbound link, form opened or sent, page broken) to `stats.kaonis.com/e`.
  The first-party counter has no cookies, visitor ID or retained IP. DNT and GPC turn it off.
  Project exposure (25% visible or clicked), a project link click and subsequent contact
  intent (email link or first form interaction) are fixed aggregate events. Each project
  is seen/opened once per page. A first contact start can credit the latest project
  opened on that page. It does not confirm delivery. No form contents leave in these events.
  The home page also counts one open, first contact, first accepted form send,
  and 30/120 active seconds per document by interface language and broad source
  (direct/unknown, search, social, other referral or internal). Hidden tabs,
  forms and time beyond 30 seconds without interaction pause the timer. These
  engagement events contain no referrer URL or typed fields.
  Add `data-track="name"` to a link to count clicks on it, and `data-event` to count them under another
  heading. Never put in a label what somebody typed.
- Dashboard: https://stats.kaonis.com (Cloudflare Access). Source in `kaonis/infra`,
  `projects/infra/cloudflare/workers/stats/`.

The home page's share image is `src/og/home.html`: run `node tests/serve.mjs`, then `npm run og`. For the
others, render a 1200x630 HTML card with headless Chrome:
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --window-size=1200,630 --screenshot=out.png card.html`

## Tests

With Node.js 22+: `npm ci`, `npx playwright install` once, then `npm test`. They run in Chromium, WebKit
and Firefox against a local copy and ask nothing of the internet. One browser at a time is kinder to
your computer: `npm test -- --project webkit`.
