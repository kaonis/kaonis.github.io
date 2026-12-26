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
