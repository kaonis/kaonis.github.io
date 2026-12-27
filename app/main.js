// Starts the parts of the page, in order.
const wide = matchMedia('(min-width: 48.01rem)')
wide.addEventListener('change', () => { for (const d of document.querySelectorAll('details.more')) d.open = wide.matches })
