import { test, expect } from './help.js'

const FETCHING = 'Fetching the physics (3 MB)…'
const log = (page) => page.locator('#log')
const type = async (page, text) => { await page.locator('#cmd').fill(text); await page.locator('#cmd').press('Enter') }
const landed = (page) => page.evaluate(() => document.querySelector('#table iframe')?.contentWindow.rigged?.debug.game.landed).catch(() => null)
const open = async (page) => {
  await page.addInitScript(() => { if (top === window) { window.counted = []; Object.defineProperty(window, 'kt', { value: (...a) => window.counted.push(a.join(' ')) }) } })
  await page.goto('/')
  await expect(page.locator('#table')).toHaveClass(/\bon\b/, { timeout: 15_000 })
}

test('every command has its answer, and the question stays readable', async ({ page }) => {
  await open(page)
  await expect(log(page)).toContainText('You found the prompt. Type your name and press Enter.')
  const answers = {
    help: 'Anything else gets smashed into blocks.', whoami: 'harry. Senior full-stack engineer, Athens. Tabs > spaces (fight me).', ls: 'ilioupoli.app',
    'git log': 'Real commits. The first two were at night.', cv: 'Here: Harry_Kaonis_CV.pdf', email: 'harry@kaonis.com', sound: 'Sound on. Break something.', 'SOUND ': 'Sound off.',
    fix: 'Nothing to fix. That’s a first.', light: 'Good morning.', dark: 'Lights off, lamp on.', 'hire harry': 'Permission denied. Try sudo hire harry.', sudo: 'Permission denied.',
    exit: 'There’s no exit. There’s an email button, though.', coffee: 'Already had it.', 'npm install': 'added 1,204 packages. 0 of them looked at.', 'git blame': 'It was me. It’s always me.',
    pwd: '/athens/desk/2nd-coffee', '?': 'Anything else gets smashed into blocks.', man: 'Anything else gets smashed into blocks.', vim: 'You’re in vim now. Good luck.', hello: 'Still in vim. (:q)', ':q': 'You got out. Most people never do.',
  }
  for (const [ask, answer] of Object.entries(answers)) {
    await type(page, ask)
    const question = log(page).locator('.cmd').last()
    await expect(question).toHaveText(ask.trim())
    await expect(log(page).locator('p').last()).toContainText(answer)
    const cut = await question.evaluate((p) => p.getBoundingClientRect().top - p.parentElement.getBoundingClientRect().top)
    expect(cut, `the question “${ask}” is cut off`).toBeGreaterThanOrEqual(-0.5)
  }
  await type(page, 'clear')
  await expect(log(page).locator('p')).toHaveCount(0)
})

test('typing anywhere goes into the prompt while it is on screen', async ({ page }) => {
  await open(page)
  await page.mouse.click(300, 30)
  await page.keyboard.type('whoami')
  await page.keyboard.press('Enter')
  await expect(log(page)).toContainText('Tabs > spaces')
})

test('a name is fetched for once, thrown, greeted, and put in the form', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page)
  await type(page, 'Maria')
  await expect(log(page).getByText(FETCHING)).toHaveCount(1)
  await expect(log(page)).toContainText('Nice to meet you, Maria. Leave me a note, your name’s already on it.', { timeout: 20_000 })
  expect(await landed(page)).toBe('MARIA')
  await expect(page.locator('#n-name')).toHaveValue('Maria')
  await type(page, 'Zoe')
  await expect(log(page)).toContainText('Nice to meet you, Zoe.', { timeout: 20_000 })
  await expect(log(page).getByText(FETCHING)).toHaveCount(1)
  await expect(page.locator('#n-name')).toHaveValue('Zoe')
  await page.locator('#n-name').fill('Anna Papadopoulou')
  await type(page, 'Nikos')
  await expect(log(page)).toContainText('Nice to meet you, Nikos.', { timeout: 20_000 })
  await expect(page.locator('#n-name')).toHaveValue('Anna Papadopoulou')
  expect(await page.evaluate(() => window.counted.filter((c) => c.startsWith('play')))).toEqual(['play threw', 'play threw', 'play threw'])
  await log(page).getByRole('button', { name: 'Leave me a note' }).last().click()
  await expect(page.locator('#n-mail')).toBeFocused()
})

test('odd names are plain text, with a reason', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page)
  for (const odd of ['<b>x</b>', '🙂']) {
    await type(page, odd)
    await expect(log(page).locator('.cmd').last()).toHaveText(odd)
    await expect(log(page).locator('p').last()).toContainText(/The blocks can.t spell/)
  }
  await expect(log(page).locator('b')).toHaveCount(0)
  await expect(log(page).getByText(FETCHING)).toHaveCount(0)
  await expect(page.locator('#n-name')).toHaveValue('')
  const long = 'Konstantinos Papadimitropoulos of Athens!'
  await page.locator('#cmd').pressSequentially(long)
  await page.locator('#cmd').press('Enter')
  await expect(log(page).locator('.cmd').last()).toHaveText(long.slice(0, 40))
  await expect(log(page).locator('p').last()).not.toHaveText(long.slice(0, 40))
})

test('when the physics doesn’t arrive, the name in the form did', async ({ page }) => {
  for (const f of ['**/rigged/rigged.wasm', '**/rigged/hops.pack']) await page.route(f, (r) => r.fulfill({ status: 404, body: '' }))
  await open(page)
  await type(page, 'Maria')
  await expect(log(page)).toContainText('The physics didn’t arrive. The name in the form did.', { timeout: 20_000 })
  await expect(page.locator('#n-name')).toHaveValue('Maria')
  await type(page, 'sudo hire harry')
  await expect(log(page).locator('p').last()).toHaveText('The physics didn’t arrive. The offer stands.', { timeout: 20_000 })
  await type(page, 'whoami')
  await expect(log(page)).toContainText('Tabs > spaces')
  expect(await page.evaluate(() => window.counted)).toEqual([])
  page.wrong.length = 0
})

test('with reduced motion nothing is fetched until you ask', async ({ page }) => {
  test.setTimeout(60_000)
  const got = []
  page.on('request', (r) => got.push(new URL(r.url()).pathname))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await type(page, 'Maria')
  await expect(page.locator('#n-name')).toHaveValue('Maria')
  const anyway = log(page).getByRole('button', { name: 'Throw it anyway (3 MB, it moves)' })
  await expect(anyway).toBeVisible()
  expect(got.filter((f) => f.startsWith('/rigged/'))).toEqual([])
  await anyway.click()
  await expect.poll(() => landed(page), { timeout: 25_000 }).toBe('MARIA')
})

test('sudo hire harry', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page)
  await type(page, 'sudo hire harry')
  await expect(log(page)).toContainText('Permission granted.')
  await expect(log(page).getByRole('link', { name: 'Write the email' })).toHaveAttribute('href', 'mailto:harry@kaonis.com?subject=sudo%20hire%20harry')
  await expect(log(page).getByRole('link', { name: 'read the CV first' })).toHaveAttribute('data-track', 'terminal')
  await expect.poll(() => landed(page), { timeout: 25_000 }).toBe('HIRED')
  await expect(page.locator('#n-name')).toHaveValue('')
})

test('break and fix from the prompt', async ({ page }) => {
  await open(page)
  await type(page, 'break')
  await expect(log(page)).toContainText('// You broke it. Everything it admits to is true.', { timeout: 15_000 })
  await type(page, 'break')
  await expect(log(page)).toContainText('Already broken. Try fix.')
  await type(page, 'fix')
  await expect(log(page)).toContainText('// Good as new.', { timeout: 15_000 })
})

test('a name thrown on the broken page stands, also after fixing it', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page)
  await type(page, 'break')
  await expect(log(page)).toContainText('// You broke it.', { timeout: 15_000 })
  await type(page, 'Maria')
  await expect(log(page)).toContainText('Nice to meet you, Maria.', { timeout: 20_000 })
  await type(page, 'fix')
  await expect(log(page)).toContainText('// Good as new.', { timeout: 15_000 })
  await expect.poll(() => landed(page), { timeout: 15_000 }).toBe('MARIA')
  expect(await page.evaluate(() => document.querySelector('#table iframe').contentWindow.rigged.debug.game.fallen)).toBe(false)
})

test('Enter on the empty prompt explains it, and fetches nothing', async ({ page }) => {
  await open(page)
  await page.locator('#cmd').press('Enter')
  await expect(log(page)).toContainText('Anything else gets smashed into blocks.')
  await expect(log(page).getByText(FETCHING)).toHaveCount(0)
})
