import { test, expect, type Page } from '@playwright/test'
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const snap = async (page: Page, name: string) => {
  if (!process.env.CAPTURE_GAME) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: '.checks/' + name + '.png', fullPage: true })
}
test('three phones play a full match, reconnect, reveal, replay and leave', async ({
  browser,
  page,
}) => {
  const problems: string[] = []
  const players = await Promise.all(
    ['Alex', 'Jamie', 'Sam'].map(async (name, i) => {
      const context = await browser.newContext({
        viewport: { width: [280, 320, 390][i], height: 844 },
        hasTouch: true,
        isMobile: true,
      })
      return { name, phone: await context.newPage() }
    }),
  )
  for (const client of [page, ...players.map((p) => p.phone)])
    client.on('pageerror', (err) => problems.push(err.message))
  await page.goto('/')
  await button(page, 'How to play').click()
  await button(page, 'Got it!').click()
  await button(page, 'Host a game').click()
  const code = await page.getByTestId('code').innerText()
  await Promise.all(
    players.map(async ({ phone, name }, i) => {
      if (i === 0) {
        await phone.goto('/')
        await button(phone, 'Join a game').click()
        await phone.getByLabel('Room code').fill(code.toLowerCase())
      } else await phone.goto('/play/' + code)
      await phone.getByLabel('Your name').fill(name)
      await button(phone, 'Join room').click()
      await expect(phone.getByText('You’re in!')).toBeVisible()
    }),
  )
  await expect(button(page, 'Start game')).toBeEnabled()
  await snap(page, 'lobby')
  await page.reload()
  await button(page, 'Start game').click()
  // The animated hand must pivot on the hub even when CSS motion is active.
  const pivotError = await players[0].phone
    .locator('main svg[role=img] path[fill="#ff5758"]')
    .evaluate((el: SVGPathElement) => {
      const origin = new DOMPoint(300, 300)
      const pivot = origin.matrixTransform(el.getScreenCTM()!)
      const hub = origin.matrixTransform(el.ownerSVGElement!.getScreenCTM()!)
      return Math.hypot(pivot.x - hub.x, pivot.y - hub.y)
    })
  expect(pivotError).toBeLessThan(0.5)
  await snap(players[0].phone, 'writing')
  const first = players[0].phone
  await first.getByLabel('Your clue').fill('First draft')
  await button(first, 'Submit clue').click()
  await expect(page.getByText('1 of 3 ready')).toBeVisible()
  await first.reload()
  await button(first, 'Undo clue').click()
  await expect(first.getByLabel('Your clue')).toHaveValue('First draft')
  await expect(page.getByText('0 of 3 ready')).toBeVisible()
  const targets = new Map<string, number>()
  await Promise.all(
    players.map(async ({ phone, name }) => {
      const needle = await phone
        .getByRole('img', { name: /^Needle/ })
        .getAttribute('aria-label')
      targets.set(name, Number(needle!.match(/\d+/)![0]))
      const word = name === 'Alex' ? 'Supercalifragilisticexpialidocious ' : ''
      await phone.getByLabel('Your clue').fill(word + name + ' clue')
      await button(phone, 'Submit clue').click()
    }),
  )
  for (let i = 0; i < 3; i++) {
    const clue = page.getByRole('heading', { name: / clue”/ })
    await expect(clue).toBeVisible()
    const text = await clue.innerText()
    const author = players.find((p) => text.includes(p.name))!
    for (const { phone } of players) {
      await expect(phone.getByRole('heading', { name: text })).toBeVisible()
      const overflow = await phone.evaluate(() => {
        const root = document.documentElement
        return root.scrollWidth - root.clientWidth
      })
      expect(overflow).toBe(0)
    }
    await expect(page.locator('main svg[role=img]')).toHaveCount(0)
    const scale = page.getByRole('group', { name: 'Scale' })
    await expect(scale.locator('span')).toHaveCount(2)
    await expect(scale.locator('svg')).toBeVisible()
    if (!i) await snap(page, 'intro')
    const guessers = players.filter((p) => !text.includes(p.name))
    expect(guessers).toHaveLength(2)
    const [one, two] = guessers.map((p) => p.phone)
    await expect(button(one, 'Lock in guess')).toBeVisible({ timeout: 10000 })
    await expect(
      author.phone.getByText('Your clue! Watch your pals guess.'),
    ).toBeVisible()
    await expect(author.phone.locator('main svg[role=img]')).toHaveCount(0)
    const hostDial = page.getByRole('img', { name: 'Dial, waiting for guesses' })
    const questionMark = hostDial.locator('g')
    const pointer = 'g:has(> path[fill="#ff5758"])'
    await expect(hostDial.locator(pointer)).toHaveCount(0)
    await expect(questionMark).toHaveCSS('animation-iteration-count', 'infinite')
    if (!i) {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(questionMark).toBeVisible()
      await expect(questionMark).toHaveCSS('animation-name', 'none')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    await expect(scale.locator('svg')).toHaveCount(0)
    const svg = one.locator('main svg[role=img]')
    await expect(svg.locator(pointer)).toHaveCSS('animation-name', 'none')
    const box = (await svg.boundingBox())!
    await one.touchscreen.tap(
      box.x + box.width * 0.28,
      box.y + box.height * 0.5,
    )
    const slider = one.getByRole('slider')
    expect(Number(await slider.inputValue())).toBeLessThan(50)
    await slider.press('ArrowRight')
    if (!i) {
      const draft = await slider.inputValue()
      await button(one, 'Lock in guess').click()
      await expect(page.getByText('1 of 2 guesses locked in')).toBeVisible()
      await expect(button(author.phone, 'Undo guess')).toHaveCount(0)
      await one.reload()
      await button(one, 'Undo guess').click()
      await expect(slider).toHaveValue(draft)
      await expect(page.getByText('0 of 2 guesses locked in')).toBeVisible()
      // Give the writer 7, the second guesser 4 and the first guesser 3.
      const target = targets.get(author.name)!
      for (const [phone, value] of [
        [one, target + (target < 50 ? 8 : -8)],
        [two, target],
      ] as const) {
        const dial = phone.locator('main svg[role=img]')
        const { width } = (await dial.boundingBox())!
        const angle = (value * Math.PI) / 100
        await dial.tap({
          position: {
            x: width * (0.5 - 0.4 * Math.cos(angle)),
            y: width * (0.5 - 0.4 * Math.sin(angle)),
          },
        })
      }
      await snap(one, 'guessing')
    }
    await button(one, 'Lock in guess').click()
    await expect(one.getByText('Guess locked in!')).toBeVisible()
    await expect(one.locator('main svg[role=img]')).toHaveCount(0)
    if (!i) {
      await snap(page, 'waiting')
    }
    await button(two, 'Lock in guess').click()
    await expect(page.getByText('Guesses are in!')).toBeVisible()
    await expect(hostDial).toHaveCount(0)
    await expect(button(one, 'Undo guess')).toHaveCount(0)
    await expect(page.getByText('The hidden needle!')).toBeVisible({
      timeout: 10000,
    })
    if (!i) {
      const points = page.locator('main strong:visible')
      await expect(points).toHaveText(['+7'])
      await expect(one.getByText(/You earned/)).toHaveCount(0)
      await expect(one.getByText(/· 0 pts/)).toBeVisible()
      await expect(points).toHaveText(['+7', '+4'])
      await expect(points).toHaveText(['+7', '+4', '+3'])
      await expect(one.getByText('You earned 3 points!')).toBeVisible()
      await expect(one.getByText(/· 3 pts/)).toBeVisible()
      await snap(page, 'reveal')
    }
    await button(page, 'Continue').click()
    if (i === players.length - 1) break
    await expect(page.getByText('Leaderboard')).toBeVisible()
    await button(page, 'Continue').click()
  }
  await expect(button(page, 'Play again')).toBeVisible()
  await snap(page, 'winners')
  await button(players[0].phone, 'Play again').click()
  await expect(button(page, 'Start game')).toBeEnabled()
  await button(players[1].phone, 'Leave room').click()
  await expect(button(page, 'Start game')).toBeDisabled()
  await button(page, 'End room').click()
  await page.getByRole('dialog').getByText('End room', { exact: true }).click()
  await expect(
    players[0].phone.getByText('This room has closed.'),
  ).toBeVisible()
  expect(problems).toEqual([])
  await Promise.all(players.map((p) => p.phone.context().close()))
})
