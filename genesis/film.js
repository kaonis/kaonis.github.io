// Keep the native player available when scripting is disabled.
for (const video of document.querySelectorAll('.film video')) {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', 'Watch Genesis gameplay, 35 seconds, silent')
  button.innerHTML = 'Watch film <span>0:35</span>'
  video.controls = false
  video.after(button)
  function revealPlayer() {
    button.remove()
    video.controls = true
  }
  video.addEventListener('play', revealPlayer, { once: true })
  button.addEventListener('click', () => {
    revealPlayer()
    video.focus()
    video.play().catch(() => { /* Keep native controls for a manual retry. */ })
  })
}

// Genesis suppresses referrers. Accept just this explicit arrival signal.
if (location.hash === '#from-game') {
  document.addEventListener('DOMContentLoaded', () => window.kt?.('click', 'genesis-arrival'), { once: true })
}
document.querySelector('.film video')?.addEventListener('playing', () => {
  window.kt?.('click', 'genesis-film')
}, { once: true })
