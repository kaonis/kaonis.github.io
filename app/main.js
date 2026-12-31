// Starts the parts of the page, in order.
import { flip, on } from './break.js'
import { $, $$, has3D, now, root } from './dom.js'
import { cancelLine, typeLine } from './line.js'
import { look } from './look.js'
import { sound } from './sound.js'
import { table } from './table.js'
import { print } from './terminal.js'

const wide = matchMedia('(min-width: 48.01rem)')
wide.addEventListener('change', () => { for (const d of $$('details.more')) d.open = wide.matches })

/** For the tests, and for people who open the console. */
const site = (window.site = { blocks: null, flip, now, table })

look.tell((asked) => { site.blocks?.repaint(); if (asked) sound.taste() }, (x, y, on) => site.blocks?.lamp(x, y, on))
look.set(look.dark, false)
on.start = cancelLine
on.wreck = (broken) => site.blocks?.wreck(broken)
on.end = (broken) => print(broken ? '// You broke it. Everything it admits to is true.' : '// Good as new.', 'dim')

/** The projects' blocks. Without 3D the pictures do the work alone. */
async function loadBlocks() {
  try {
    const { start } = await import('./blocks.js')
    root.classList.add('blocks')
    site.blocks = start({
      canvas: $('#blocks canvas'),
      slots: $$('[data-blocks]').map((el) => ({ el, name: el.dataset.blocks })),
      onland: (count, part, hard) => sound.knock(count, hard, part),
    })
    if (now.broken) site.blocks.wreck(true)
  } catch (e) {
    root.classList.remove('blocks', 'with-mug')
    console.warn(e)
  }
}

typeLine()
if (has3D) {
  table.open().catch((e) => { console.warn(e); if (!table.rigged()) sound.hide() })

  // Keep the second 3D scene off the first screen. Allow a head start on scroll
  // and handle direct links to projects or the mug at the end of the page.
  root.classList.add('with-mug') // Reserve its space so the form stays put when the module arrives.
  const nearby = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    nearby.disconnect()
    loadBlocks()
  }, { rootMargin: '700px 0px' })
  nearby.observe($('#work'))
  nearby.observe($('#contact'))
} else sound.hide()

console.log('%cYou opened the console. We’d get on.', 'font:700 20px monospace;color:#d9331a', '\nharry@kaonis.com')
