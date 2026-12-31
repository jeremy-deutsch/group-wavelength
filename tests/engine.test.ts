import { expect, test } from 'vitest'
import { act, advance, join, newGame, project, scoreGuess } from '../src/engine'
import { action, fromServer } from '../src/protocol'

function setup() {
  const game = newGame()
  for (const n of ['Sam', 'Aria', 'Leo']) join(game, n)
  const online = new Set(game.players.map((p) => p.id))
  expect(act(game, 'host', { type: 'start' }, 0, online)).toBeUndefined()
  const [writer, a, b] = game.rounds.map((r) => r.author)
  const view = (id = 'host') =>
    fromServer.parse({ type: 'state', now: 0, view: project(game, id, online) })
  function ready() {
    for (const p of game.players)
      act(game, p.id, { type: 'clue', clue: p.name + ' clue' }, 10, online)
    advance(game, game.deadline!)
    expect(game.phase).toBe('guessing')
  }
  return { game, online, writer, a, b, ready, view }
}
test('score thresholds are inclusive and symmetrical', () => {
  for (const [d, s] of [
    [0, 4],
    [3, 4],
    [4, 3],
    [9, 3],
    [10, 2],
    [15, 2],
    [16, 0],
    [50, 0],
  ]) {
    expect(scoreGuess(50 + d, 50)).toBe(s)
    expect(scoreGuess(50 - d, 50)).toBe(s)
  }
})
test('rejects malformed submissions before dispatch', () => {
  for (const n of [-1, 101, 1.5, '50', null])
    expect(action.safeParse({ type: 'guess', value: n }).success).toBe(false)
  expect(action.safeParse({ type: 'clue', clue: '   ' }).success).toBe(false)
})
test('only the writer sees their own target, other clues and guesses stay private', () => {
  const { view, game, a, writer, online, ready } = setup()
  const serialized = () => JSON.stringify(view())
  expect(serialized()).not.toMatch(/"target"|"token"|"scale"/)
  expect(JSON.stringify(view(writer))).toContain(
    JSON.stringify(game.rounds[0].scale),
  )
  expect(JSON.stringify(view(a))).not.toContain(
    JSON.stringify(game.rounds[0].scale),
  )
  ready()
  expect(
    act(game, writer, { type: 'guess', value: 10 }, 4000, online),
  ).toBeTruthy()
  act(game, a, { type: 'guess', value: 20 }, 4000, online)
  expect(act(game, a, { type: 'guess', value: 99 }, 4000, online)).toBeTruthy()
  expect(serialized()).not.toMatch(/"guess"|"target"|"token"/)
  expect(serialized()).not.toContain(game.rounds[1].clue)
  expect(game.rounds[0].guesses[a]).toBe(20)
})
test('undo reopens only the writer’s prompt until the last clue is in', () => {
  const { game, online, writer, a, b } = setup()
  const submit = (id: string, clue: string) =>
    act(game, id, { type: 'clue', clue }, 10, online)
  const undo = (id: string) => act(game, id, { type: 'undo' }, 10, online)
  const prompt = project(game, writer, online).prompt
  submit(writer, 'Draft')
  submit(a, 'Other clue')
  expect(project(game, writer, online).ownClue).toBe('Draft')
  expect(project(game, 'host', online).ownClue).toBeUndefined()
  expect(project(game, b, online).ownClue).toBeUndefined()
  expect(undo('host')).toBeTruthy()
  expect(undo(b)).toBeTruthy()
  expect(undo(writer)).toBeUndefined()
  expect(undo(writer)).toBeTruthy()
  expect(project(game, writer, online).prompt).toEqual(prompt)
  submit(b, 'Third clue')
  expect(game.phase).toBe('writing')
  expect(project(game, a, online).ownClue).toBe('Other clue')
  submit(writer, 'Revision')
  expect(game.phase).toBe('intro')
  expect(undo(writer)).toBeTruthy()
  expect(game.rounds[0].clue).toBe('Revision')
})
test('undo accepts a zero guess and only the replacement scores', () => {
  const { game, online, writer, a, b, ready } = setup()
  ready()
  const undo = (id: string) => act(game, id, { type: 'undo' }, 4000, online)
  act(game, a, { type: 'guess', value: 0 }, 4000, online)
  expect(project(game, a, online).ownGuess).toBe(0)
  for (const id of ['host', writer, b]) {
    expect(project(game, id, online).ownGuess).toBeUndefined()
    expect(undo(id)).toBeTruthy()
  }
  expect(undo(a)).toBeUndefined()
  expect(undo(a)).toBeTruthy()
  act(game, b, { type: 'guess', value: 20 }, 4000, online)
  expect(game.phase).toBe('guessing')
  const r = game.rounds[0]
  act(game, a, { type: 'guess', value: r.target }, 4000, online)
  expect(game.phase).toBe('guesses')
  expect(undo(a)).toBeTruthy()
  advance(game, game.deadline!)
  expect(r.points[a]).toBe(4)
})
test('undo keeps the deadline and a withdrawn guess earns no points', () => {
  const { game, online, a, ready } = setup()
  ready()
  const deadline = game.deadline!
  const r = game.rounds[0]
  act(game, a, { type: 'guess', value: r.target }, deadline - 2, online)
  act(game, a, { type: 'undo' }, deadline - 1, online)
  expect(game.deadline).toBe(deadline)
  advance(game, deadline)
  expect(r.guesses).toEqual({})
  advance(game, game.deadline!)
  expect(game.players.map((p) => p.score)).toEqual([0, 0, 0])
})
test('timeout reveals locked guesses first and awards exactly once', () => {
  const { view, game, online, writer, a, b, ready } = setup()
  ready()
  const deadline = game.deadline!
  act(
    game,
    a,
    { type: 'guess', value: game.rounds[0].target },
    deadline - 1,
    online,
  )
  expect(advance(game, deadline - 1)).toBe(false)
  advance(game, deadline)
  expect(game.phase).toBe('guesses')
  expect(
    act(game, b, { type: 'guess', value: 10 }, deadline + 1, online),
  ).toBeTruthy()
  expect(JSON.stringify(view())).toContain('"guess"')
  expect(JSON.stringify(view())).not.toContain('"target"')
  const reveal = game.deadline!
  advance(game, reveal)
  expect(advance(game, reveal)).toBe(false)
  expect(JSON.stringify(view())).toContain('"target"')
  expect(game.players.map((p) => p.score).sort()).toEqual([0, 4, 4])
  expect(game.rounds[0].points[writer]).toBe(4)
})
test('sums points for the author, finishes one round per player and resets', () => {
  const { game, online, ready } = setup()
  ready()
  for (const [i, r] of game.rounds.entries()) {
    expect(game.phase).toBe('guessing')
    for (const p of game.players.filter((p) => p.id !== r.author))
      act(
        game,
        p.id,
        { type: 'guess', value: r.target },
        game.deadline! - 1,
        online,
      )
    expect(game.phase).toBe('guesses')
    advance(game, game.deadline!)
    expect(r.points[r.author]).toBe(8)
    expect(game.phase).toBe('reveal')
    advance(game, game.deadline!)
    if (i === game.rounds.length - 1) break
    expect(game.phase).toBe('leaderboard')
    advance(game, game.deadline!)
    expect(game.phase).toBe('intro')
    advance(game, game.deadline!)
  }
  expect(game.phase).toBe('winners')
  expect(game.deadline).toBeNull()
  expect(game.finalScores?.map((p) => p.score)).toEqual([16, 16, 16])
  act(game, 'host', { type: 'replay' }, 200000, online)
  expect(game.phase).toBe('lobby')
  expect(game.players.map((p) => p.score)).toEqual([0, 0, 0])
  expect(game.rounds).toEqual([])
})
test('host controls are enforced and a stalled room can recover', () => {
  const { game, a, b, online } = setup()
  expect(act(game, a, { type: 'remove', id: b }, 0, online)).toBeTruthy()
  expect(join(game, 'late')).toEqual(expect.any(String))
  act(game, 'host', { type: 'remove', id: b }, 0, online)
  expect(game.phase).toBe('lobby')
  expect(act(game, 'host', { type: 'start' }, 0, online)).toBeTruthy()
})
