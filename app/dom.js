// What every part of the page uses.
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const root = document.documentElement
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
/** Less movement, or less data. Then the page keeps still and fetches nothing big. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData
export const has3D = !calm && (() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
})()
/** `busy` while the page is breaking or being fixed. */
export const now = { broken: false, busy: false }
