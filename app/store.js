// Remembers a choice, unless the browser won't let us. Then everything still works, once.
export function get(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function set(key, value) {
  try { localStorage.setItem(key, value) } catch { /* fine */ }
}
