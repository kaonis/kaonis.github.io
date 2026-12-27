// Starts the parts of the page, in order.
import { $, $$, calm, has3D, root } from './dom.js'

const wide = matchMedia('(min-width: 48.01rem)')
wide.addEventListener('change', () => { for (const d of $$('details.more')) d.open = wide.matches })

/** For the tests, and for people who open the console. */
const site = (window.site = { blocks: null })

/** The projects' blocks. Without 3D the pictures do the work alone. */
async function loadBlocks() {
  if (!has3D) return
  try {
    const { start } = await import('./blocks.js')
    root.classList.add('blocks')
    site.blocks = start({ canvas: $('#blocks canvas'), slots: $$('[data-blocks]').map((el) => ({ el, name: el.dataset.blocks })) })
  } catch (e) {
    root.classList.remove('blocks')
    console.warn(e)
  }
}
loadBlocks()
