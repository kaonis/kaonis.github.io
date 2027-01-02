/* Anonymous, cookieless event counter for harry.kaonis.com.
   Counts actions and active-time milestones at stats.kaonis.com.
   No cookies, no visitor id, no IP stored. */
(function () {
  if (location.origin !== 'https://harry.kaonis.com' || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  var ENDPOINT = 'https://stats.kaonis.com/e';
  var projects = new Set(['goev', 'genesis', 'mip', 'rigged', 'shortlist', 'woly', 'viperbar', 'ilioupoli']);
  var seen = new Set(), opened = new Set(), lastProject, contacted = false;
  function post(url, data) {
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    try {
      fetch(url, { method: 'POST', body: JSON.stringify(data), keepalive: true,
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }).catch(function () {});
    } catch (e) { /* never break the page */ }
  }
  function referralChannel() {
    try {
      const url = new URL(document.referrer);
      if (!/^https?:$/.test(url.protocol)) return 'direct';
      const host = url.hostname;
      if (host === location.hostname) return 'internal';
      if (/(^|\.)(google\.(com|gr|com\.cy|co\.uk|ie|de|fr|it|es|ca|com\.au|co\.in|co\.jp)|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|search\.brave\.com)$/.test(host)) return 'search';
      if (/(^|\.)(instagram\.com|facebook\.com|x\.com|t\.co|tiktok\.com|reddit\.com|linkedin\.com|youtube\.com|threads\.(com|net)|whatsapp\.com)$/.test(host)) return 'social';
      return 'referral';
    } catch {
      return 'direct';
    }
  }
  const engagement = new Set();
  const eligible = () => location.pathname === '/' && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl;
  function mark(n) {
    if (!eligible() || engagement.has(n) || (n !== 'open' && !engagement.has('open'))) return;
    engagement.add(n);
    post(ENDPOINT + '?op=engage', { v: 1, n, lang: 'en', channel: referralChannel() });
  }
  function measureEngagement() {
    let active = 0;
    // Count at most 30 seconds from entry or the last interaction. Store no event data.
    let last = performance.now();
    let visible = !document.hidden && !document.activeElement?.closest('form');
    let until = visible ? last + 30000 : last;
    let timer;
    function advance() {
      clearTimeout(timer);
      const now = performance.now();
      if (visible && eligible()) {
        active += Math.max(0, Math.min(now, until) - last);
        if (active >= 30000) mark('active30');
        if (active >= 120000) mark('active120');
      }
      last = now;
    }
    function schedule() {
      if (!visible || active >= 120000 || last >= until) return;
      const target = active < 30000 ? 30000 : 120000;
      timer = setTimeout(tick, Math.min(until - last, target - active));
    }
    function tick() {
      advance();
      schedule();
    }
    function resume() {
      advance();
      if (!document.hidden && eligible() && !document.activeElement?.closest('form')) {
        visible = true;
        until = last + 30000;
        mark('open');
        schedule();
      }
    }
    function visibility() {
      advance();
      visible = !document.hidden && !document.activeElement?.closest('form');
      if (!document.hidden && !engagement.has('open')) {
        // A background load starts its first active interval only when shown.
        if (visible) until = last + 30000;
        mark('open');
      }
      schedule();
    }
    if (!document.hidden) mark('open');
    schedule();
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('focusin', visibility);
    for (const type of ['pointerdown', 'keydown', 'scroll']) {
      document.addEventListener(type, resume, { passive: true });
    }
  }
  if (eligible()) measureEngagement();
  function projectEvent(name, label) {
    post(ENDPOINT + '?op=aggregate-v2', { v: 2, n: name, l: label });
  }
  function exposed(label) {
    if (!projects.has(label) || seen.has(label)) return;
    seen.add(label);
    projectEvent('project_seen', label);
  }
  function send(name, label) {
    // At most one contact start per page. Attribute to the most recently opened project.
    if (!contacted && (name === 'email' || (name === 'form' && label === 'opened'))) {
      contacted = true;
      mark('outcome');
      if (lastProject) projectEvent('contact_after_project', lastProject);
    }
    if (name === 'form' && label === 'sent') mark('success');
    var referrer = '';
    if (name === 'view' && document.referrer) {
      try { referrer = new URL(document.referrer).hostname; } catch (e) { /* unavailable */ }
    }
    post(ENDPOINT, { s: location.hostname, p: location.pathname, n: name, l: label || '', r: referrer });
  }
  window.kt = send;
  send('view');
  if (window.IntersectionObserver) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.intersectionRatio < 0.25) return;
        exposed(entry.target.dataset.project);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.25 });
    document.querySelectorAll('#work [data-project]').forEach(function (node) { observer.observe(node); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var card = a.closest('#work [data-project]');
    if (card && projects.has(card.dataset.project) && (card === a || a.matches('.go, .win'))) {
      lastProject = card.dataset.project;
      exposed(lastProject);
      if (!opened.has(lastProject)) {
        opened.add(lastProject);
        projectEvent('project_opened', lastProject);
      }
    }
    var href = a.getAttribute('href') || '';
    if (a.dataset.event) send(a.dataset.event, a.dataset.track);
    else if (/^mailto:/i.test(href)) send('email', a.dataset.track || 'mailto');
    else if (a.host && a.host !== location.host) send('outbound', a.host);
    else if (a.dataset.track) send('click', a.dataset.track);
  }, true);
})();
