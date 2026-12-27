// What every part of the page uses.
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const root = document.documentElement
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
/** Less movement, or less data. Then the page keeps still and fetches nothing big. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData
/** Drawn by the processor instead of a graphics card, the blocks freeze the page (Google's crawler, virtual desktops). */
const SLOW = /swiftshader|llvmpipe|softpipe|software|basic render/i
/** Whether there is 3D, and whether it is fast. */
export const can3D = (() => {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  let by = gl.getParameter(gl.RENDERER)
  // Chrome gives the real name only on request. Firefox gives it at once, and grumbles when asked.
  if (/^WebKit/.test(by) && gl.getExtension('WEBGL_debug_renderer_info')) by = gl.getParameter(0x9246)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !SLOW.test(by)
})()
export const has3D = can3D && !calm
/** `busy` while the page is breaking or being fixed. */
export const now = { broken: false, busy: false }
