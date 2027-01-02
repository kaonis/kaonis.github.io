/* Anonymous, cookieless event counter for harry.kaonis.com.
   Sends {site, path, event, label} to stats.kaonis.com, which keeps only daily totals.
   No cookies, no visitor id, no IP stored. */
(function () {
  if (location.origin !== 'https://harry.kaonis.com' || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  var ENDPOINT = 'https://stats.kaonis.com/e';
  var projects = new Set(['goev', 'genesis', 'mip', 'rigged', 'shortlist', 'woly', 'viperbar', 'ilioupoli']);
  var seen = new Set(), opened = new Set(), lastProject, contacted = false;
  function post(url, data) {
    try {
      fetch(url, { method: 'POST', body: JSON.stringify(data), keepalive: true,
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }).catch(function () {});
    } catch (e) { /* never break the page */ }
  }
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
      if (lastProject) projectEvent('contact_after_project', lastProject);
    }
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
