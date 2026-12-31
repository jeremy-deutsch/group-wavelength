import { test, expect } from '@playwright/test'
import { decode, fromServer, type RequestMessage } from '../src/protocol'

test('12 players, overlapping guesses and a real 30-second timeout', async ({
  page,
  baseURL,
}) => {
  await page.goto('/')
  await page.getByText('Host a game').click()
  const code = await page.getByTestId('code').innerText()
  let waiting = ''
  const sockets = Array.from({ length: 12 }, (_, i) => {
    const ws = new WebSocket(
      baseURL!.replace('http', 'ws') + '/api/rooms/' + code,
    )
    const send = (data: RequestMessage) => ws.send(JSON.stringify(data))
    let sent = -1
    ws.onmessage = ({ data }) => {
      const result = decode(fromServer, data)
      if (!result.success) throw new Error('Bad message from server')
      const msg = result.data
      if (msg.type === 'welcome')
        send({ type: 'join', name: 'Player ' + (i + 1) })
      if (msg.type !== 'state' || sent === msg.view.step) return
      const { step, phase, round, me } = msg.view
      sent = step
      if (phase === 'writing')
        send({ type: 'act', step, action: { type: 'clue', clue: 'Iced tea' } })
      if (phase === 'guessing' && round?.author !== me) {
        if (!waiting) waiting = me
        if (waiting !== me)
          send({ type: 'act', step, action: { type: 'guess', value: 50 } })
      }
    }
    return ws
  })
  try {
    await expect(page.getByText('Players (12/12)')).toBeVisible()
    await page.getByText('Start game').click()
    await expect(page.getByText('10 of 11 guesses locked in')).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByText('Guesses are in!')).toBeVisible({
      timeout: 35000,
    })
    await expect(page.getByText('The hidden needle!')).toBeVisible({
      timeout: 10000,
    })
    await expect(page.locator('main strong:visible')).toHaveCount(12, {
      timeout: 6000,
    })
    if (process.env.CAPTURE_GAME)
      await page.screenshot({ path: '.checks/twelve.png', fullPage: true })
    await expect(page.locator('main svg text')).toHaveCount(10)
  } finally {
    for (const ws of sockets) ws.close()
  }
})
