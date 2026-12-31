import { z } from 'zod'

export const MIN = 3,
  MAX = 12
export const REVEAL_MS = 6500
export const SCORE_DISTANCE = { 4: 3, 3: 9, 2: 15 } as const
export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}$/, 'Enter a four-letter room code.')
export const nameSchema = z.string().trim().min(1, 'Enter your name.').max(16)
export const clueSchema = z
  .string()
  .trim()
  .min(1, 'Write a clue first.')
  .max(70)
export const dial = z.int().min(0).max(100)
export const pair = z.tuple([z.string(), z.string()])
export const created = z.object({ code: codeSchema, token: z.uuid() })
export const phase = z.enum([
  'lobby',
  'writing',
  'intro',
  'guessing',
  'guesses',
  'reveal',
  'leaderboard',
  'winners',
])
export type Phase = z.infer<typeof phase>
export const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('clue'), clue: clueSchema }),
  z.object({ type: z.literal('guess'), value: dial }),
  z.object({ type: z.literal('undo') }),
  z.object({ type: z.literal('remove'), id: z.uuid() }),
  z.object({ type: z.literal('skip') }),
  z.object({ type: z.literal('replay') }),
  z.object({ type: z.literal('exit') }),
])
export type Action = z.infer<typeof action>
// After welcome, join creates a player and resume restores an identity.
// Each act echoes the step from the latest view. Sync requests a fresh view.
export const fromClient = z.discriminatedUnion('type', [
  z.object({ type: z.literal('resume'), token: z.uuid() }),
  z.object({ type: z.literal('join'), name: nameSchema }),
  z.object({ type: z.literal('act'), step: z.int(), action }),
  z.object({ type: z.literal('sync') }),
])
export type RequestMessage = z.infer<typeof fromClient>
export const member = z.object({
  id: z.uuid(),
  name: nameSchema,
  seat: z.int(),
  score: z.int(),
})
const person = member.extend({
  online: z.boolean(),
  ready: z.boolean(),
  guess: dial.optional(),
  earned: z.int().optional(),
})
const view = z.object({
  phase,
  step: z.int(),
  me: z.string(),
  players: z.array(person),
  index: z.int(),
  total: z.int(),
  deadline: z.number().nullable(),
  // Only the submitter can recover their answer while undo is available.
  ownClue: clueSchema.optional(),
  ownGuess: dial.optional(),
  // A prompt belongs to one writer. The shared round appears later and
  // omits the target until all guess markers have been shown.
  prompt: z.object({ scale: pair, target: dial }).optional(),
  round: z
    .object({
      scale: pair,
      author: z.uuid(),
      clue: clueSchema,
      target: dial.optional(),
    })
    .optional(),
})
export type View = z.infer<typeof view>
export type Person = z.infer<typeof person>
export const fromServer = z.discriminatedUnion('type', [
  z.object({ type: z.literal('state'), view, now: z.number() }),
  z.object({ type: z.literal('error'), message: z.string() }),
  z.object({ type: z.literal('closed'), message: z.string() }),
  z.object({ type: z.literal('joined'), token: z.uuid() }),
  z.object({ type: z.literal('welcome') }),
])
export type ResponseMessage = z.infer<typeof fromServer>
// Report malformed JSON and invalid message shapes through the same Zod result.
export function decode<T extends z.ZodType>(schema: T, raw: string) {
  const json = z
    .string()
    .max(16384)
    .transform((s, ctx): unknown => {
      try {
        return JSON.parse(s)
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid JSON' })
        return z.NEVER
      }
    })
  return json.pipe(schema).safeParse(raw)
}
