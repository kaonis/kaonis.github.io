/* Anonymous, cookieless event counter for harry.kaonis.com.
   Sends {site, path, event, label} to stats.kaonis.com, which keeps only daily totals.
   No cookies, no visitor id, no IP stored. */
(function () {
  if (!/(^|\.)kaonis\.com$/.test(location.hostname)) return; // local previews send nothing
  var ENDPOINT = 'https://stats.kaonis.com/e';
  function send(name, label) {
    try {
      var body = JSON.stringify({ s: location.hostname, p: location.pathname, n: name, l: label || '', r: document.referrer ? new URL(document.referrer).hostname : '' });
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, body)) return;
      fetch(ENDPOINT, { method: 'POST', body: body, keepalive: true, mode: 'no-cors' });
    } catch (e) { /* never break the page */ }
  }
  window.kt = send;
  send('view');
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (a.dataset.event) send(a.dataset.event, a.dataset.track);
    else if (/^mailto:/i.test(href)) send('email', a.dataset.track || 'mailto');
    else if (a.host && a.host !== location.host) send('outbound', a.host);
    else if (a.dataset.track) send('click', a.dataset.track);
  }, true);
})();
