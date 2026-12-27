// Starts the parts of the page, in order.
import { $, $$, calm, has3D, root } from './dom.js'
import { look } from './look.js'
import { sound } from './sound.js'
import { table } from './table.js'

const wide = matchMedia('(min-width: 48.01rem)')
wide.addEventListener('change', () => { for (const d of $$('details.more')) d.open = wide.matches })

/** For the tests, and for people who open the console. */
const site = (window.site = { blocks: null, table })

look.tell((asked) => { site.blocks?.repaint(); if (asked) sound.taste() }, (x, y, on) => site.blocks?.lamp(x, y, on))
look.set(look.dark, false)

/** The projects' blocks. Without 3D the pictures do the work alone. */
async function loadBlocks() {
  if (!has3D) return
  try {
    const { start } = await import('./blocks.js')
    root.classList.add('blocks')
    site.blocks = start({
      canvas: $('#blocks canvas'),
      slots: $$('[data-blocks]').map((el) => ({ el, name: el.dataset.blocks })),
      onland: (count, part, hard) => sound.knock(count, hard, part),
    })
  } catch (e) {
    root.classList.remove('blocks')
    console.warn(e)
  }
}

if (has3D) table.open().catch((e) => { console.warn(e); if (!table.rigged()) sound.hide() })
else sound.hide()
loadBlocks()
