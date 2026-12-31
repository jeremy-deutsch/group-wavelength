import { useState, useEffect } from 'react'
import {
  Button,
  DialogTrigger,
  ModalOverlay,
  Modal,
  Dialog,
  Heading,
  Form,
  TextField,
  Input,
  Label,
} from 'react-aria-components'
import { QRCodeSVG } from 'qrcode.react'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Crown,
  Eye,
  LogOut,
  Play,
  RotateCcw,
  Trophy,
  Undo2,
  WifiOff,
  X,
} from 'lucide-react'
import { Join, home } from './Join'
import { useRoom } from './connection'
import {
  MIN,
  REVEAL_MS,
  clueSchema,
  type Action,
  type View,
  type Person,
} from './protocol'
import { Dial, Scale, colors } from './Dial'
import { tone } from './sound'
import a from './App.module.css'
import s from './Game.module.css'

type Controls = { game: View; act: (action: Action) => void }
function Confirm({
  title,
  description,
  onConfirm,
  remove,
}: {
  title: string
  description: string
  onConfirm: () => void
  remove?: boolean
}) {
  return (
    <DialogTrigger>
      <Button aria-label={title} className={remove ? s.remove : a.link}>
        {remove ? (
          <X />
        ) : (
          <>
            <LogOut />
            {title}
          </>
        )}
      </Button>
      <ModalOverlay className={a.overlay} isDismissable>
        <Modal className={a.modal}>
          <Dialog className={a.dialog}>
            {({ close }) => (
              <>
                <Heading slot="title">{title}?</Heading>
                <p>{description}</p>
                <Button
                  className={a.primary}
                  onPress={() => {
                    close()
                    onConfirm()
                  }}
                >
                  {remove ? 'Remove' : title}
                </Button>
                <Button className={a.link} onPress={close}>
                  Cancel
                </Button>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  )
}
function Seat({
  player,
  number = false,
}: {
  player: Person
  number?: boolean
}) {
  return (
    <span className={s.seat} style={{ background: colors[player.seat] }}>
      {number ? (
        player.seat + 1
      ) : (
        <svg
          viewBox="0 0 40 40"
          stroke="currentColor"
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path
            d={
              player.seat % 3 === 1
                ? 'M9 15l5 2-5 2M27 15v4'
                : 'M13 15v4M27 15v4'
            }
          />
          <path d={player.seat % 2 ? 'M15 25q5 5 10 0' : 'M13 24q7 11 14 0Z'} />
        </svg>
      )}
    </span>
  )
}
function Roster({
  game,
  act,
  players = game.players,
}: {
  game: View
  act?: Controls['act']
  players?: Person[]
}) {
  const author = game.round?.author
  const results = ['guesses', 'reveal'].includes(game.phase)
  return (
    <div className={s.roster}>
      {players.map((p) => (
        <motion.div
          layout
          key={p.id}
          className={s.chip}
          initial={{ scale: 0.7 }}
          animate={{ scale: 1 }}
        >
          <Seat player={p} number={results} />
          <span className={s.name}>{p.name}</span>
          {p.id === author ? (
            <Crown aria-label="Clue giver" />
          ) : !p.online ? (
            <WifiOff aria-label="Disconnected" />
          ) : p.ready && !results ? (
            <Check aria-label="Ready" />
          ) : null}
          {game.phase === 'reveal' ? (
            <span className={s.points}>
              {p.earned !== undefined && (
                <motion.strong
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 13 }}
                >
                  +{p.earned}
                </motion.strong>
              )}
            </span>
          ) : results && !p.ready && p.id !== author ? (
            '—'
          ) : null}
          {act && game.me === 'host' && (
            <Confirm
              remove
              title={'Remove ' + p.name}
              description={
                game.phase === 'writing' && game.players.length <= MIN
                  ? 'Removing this player returns everyone to the lobby.'
                  : 'They’ll be disconnected from this room.'
              }
              onConfirm={() => act({ type: 'remove', id: p.id })}
            />
          )}
        </motion.div>
      ))}
    </div>
  )
}
function Lobby({ game, act, code }: { code: string } & Controls) {
  const host = game.me === 'host'
  const link = location.origin + '/play/' + code
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const more = MIN - game.players.length
  const offline = game.players.some((p) => !p.online)
  const status =
    more > 0
      ? `Waiting for ${more} more ${more === 1 ? 'player' : 'players'}`
      : offline
        ? 'Waiting for everyone to reconnect'
        : host
          ? 'Everyone’s ready!'
          : 'Waiting for the host to start'
  return (
    <>
      <h2>{host ? 'Get your pals together!' : 'You’re in!'}</h2>
      <div className={host ? s.lobby : s.single}>
        {host && (
          <div className={s.ticket}>
            <p>Room code</p>
            <strong data-testid="code">{code}</strong>
            <QRCodeSVG
              value={link}
              size={160}
              marginSize={4}
              title="Invite link"
            />
            {local ? (
              <>
                <p>Local game on this computer</p>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={s.try}
                >
                  Open player tab
                </a>
              </>
            ) : (
              <p>Scan to join on your phone</p>
            )}
            <Button
              className={a.link}
              onPress={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2500)
                } catch {
                  setCopyError(true)
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Link copied' : 'Copy invite link'}
            </Button>
            {copyError && <p>{link}</p>}
          </div>
        )}
        <div className={a.stack}>
          {!host && <p className={a.badge}>Room {code}</p>}
          <h3>Players ({game.players.length}/12)</h3>
          <Roster game={game} act={act} />
          <p aria-live="polite">{status}</p>
          {host && (
            <Button
              className={a.primary}
              isDisabled={more > 0 || offline}
              onPress={() => act({ type: 'start' })}
            >
              <Play fill="currentColor" />
              Start game
            </Button>
          )}
        </div>
      </div>
      <Exit game={game} act={act} />
    </>
  )
}
function Exit({ game, act }: Controls) {
  return game.me === 'host' ? (
    <Confirm
      title="End room"
      description="This will disconnect every player."
      onConfirm={() => act({ type: 'exit' })}
    />
  ) : (
    <Button className={a.link} onPress={() => act({ type: 'exit' })}>
      <LogOut />
      Leave room
    </Button>
  )
}
function Undo({ game, act }: Controls) {
  return (
    <Button className={a.secondary} onPress={() => act({ type: 'undo' })}>
      <Undo2 />
      {game.phase === 'writing' ? 'Undo clue' : 'Undo guess'}
    </Button>
  )
}
function Writing({ game, act }: Controls) {
  const [clue, setClue] = useState(game.ownClue ?? '')
  if (game.me === 'host')
    return (
      <>
        <span className={a.badge}>
          {game.players.filter((p) => p.ready).length} of {game.players.length}{' '}
          ready
        </span>
        <h2>Writing clues…</h2>
        <p>Check your phone for your secret dial.</p>
        <Roster game={game} act={act} />
        <p className={s.hint}>The first round starts when everyone is ready.</p>
      </>
    )
  if (!game.prompt)
    return (
      <>
        <Check size={56} />
        <h2>Clue locked in!</h2>
        <p>Waiting for the other writers…</p>
        <Undo game={game} act={act} />
      </>
    )
  return (
    <div className={s.single}>
      <h2>Write a clue</h2>
      <Dial {...game.prompt} />
      <Form
        className={a.stack}
        onSubmit={(event) => {
          event.preventDefault()
          const result = clueSchema.safeParse(clue)
          if (result.success) act({ type: 'clue', clue: result.data })
        }}
      >
        <TextField className={a.field} value={clue} onChange={setClue}>
          <Label>Your clue</Label>
          <Input
            placeholder="Something that fits…"
            maxLength={70}
            autoComplete="off"
          />
        </TextField>
        <Button type="submit" className={a.primary} isDisabled={!clue.trim()}>
          Submit clue
          <ArrowRight />
        </Button>
      </Form>
    </div>
  )
}
function Timer({ deadline, offset }: { deadline: number; offset: number }) {
  const [time, set] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 125)
    return () => clearInterval(timer)
  }, [])
  // Recompute from the absolute deadline so throttled background tabs catch up.
  const seconds = Math.max(0, Math.ceil((deadline - time - offset) / 1000))
  useEffect(() => {
    if (seconds <= 5 && seconds > 0) tone([550])
  }, [seconds])
  return (
    <span className={s.time} data-short={seconds <= 5}>
      <Clock3 />
      {seconds}s
    </span>
  )
}
// Follow the room clock so a reconnect picks up at the current player's turn.
function useRoundScores(game: View | undefined, offset: number) {
  const deadline = game?.phase === 'reveal' ? game.deadline : null
  const count = game?.players.length ?? 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (deadline === null) {
      setShown(0)
      return
    }
    // Let the needle settle first and leave time to read the last score.
    const first = deadline - REVEAL_MS + 1000
    const last = deadline - 1500
    const interval = Math.min(900, (last - first) / (count - 1))
    let timer: number
    function update() {
      const elapsed = Date.now() + offset - first
      const visible = Math.max(0, 1 + Math.floor(elapsed / interval))
      setShown(visible)
      if (visible < count)
        timer = window.setTimeout(
          update,
          Math.ceil(visible * interval - elapsed),
        )
    }
    update()
    return () => clearTimeout(timer)
  }, [deadline, offset, count])

  if (!game || deadline === null) return game?.players
  return [...game.players]
    .sort((a, b) => b.earned! - a.earned!)
    .map((p, i) =>
      i < shown ? p : { ...p, score: p.score - p.earned!, earned: undefined },
    )
}
function Guessing({
  game,
  act,
  offset,
  roundScores,
}: Controls & { offset: number; roundScores?: Person[] }) {
  const r = game.round!
  // Dragging edits a local draft. Only "Lock in guess" sends the value.
  const [value, setValue] = useState(game.ownGuess ?? 50)
  const author = game.players.find((p) => p.id === r.author)!
  const me = game.players.find((p) => p.id === game.me)
  const host = game.me === 'host',
    guessing = game.phase === 'guessing'
  const canGuess = guessing && me && author !== me && !me.ready
  const result = game.phase === 'reveal' || game.phase === 'guesses'
  const label =
    game.phase === 'intro'
      ? author.name + ' gave the clue'
      : guessing
        ? `${author.name}’s clue`
        : game.phase === 'guesses'
          ? 'Guesses are in!'
          : 'The hidden needle!'
  return (
    <>
      <div className={a.row}>
        <span className={a.badge}>
          Round {game.index + 1} of {game.total}
        </span>
        {guessing && <Timer deadline={game.deadline!} offset={offset} />}
      </div>
      <div className={game.phase === 'intro' ? `${s.clue} ${s.intro}` : s.clue}>
        <p>{label}</p>
        <h2>“{r.clue}”</h2>
      </div>
      {result || canGuess || (guessing && host) ? (
        <Dial
          scale={r.scale}
          waiting={guessing && host}
          target={r.target}
          players={result ? game.players : undefined}
          value={canGuess ? value : undefined}
          onChange={canGuess ? setValue : undefined}
        />
      ) : (
        <Scale scale={r.scale} showArrow />
      )}
      {canGuess && (
        <div className={s.single}>
          <p>Drag the needle to match the clue.</p>
          <Button
            className={a.primary}
            onPress={() => act({ type: 'guess', value })}
          >
            Lock in guess
            <Check />
          </Button>
        </div>
      )}
      {guessing && author === me && <h3>Your clue! Watch your pals guess.</h3>}
      {guessing && me?.ready && (
        <>
          <h3>Guess locked in!</h3>
          <Undo game={game} act={act} />
        </>
      )}
      {guessing && host && (
        <>
          <p>
            {game.players.filter((p) => p.ready).length} of{' '}
            {game.players.length - 1} guesses locked in
          </p>
          <Roster game={game} />
        </>
      )}
      {result && <Roster game={game} players={roundScores} />}
    </>
  )
}
function Scores({ game, act }: Controls) {
  const final = game.phase === 'winners'
  const sorted = [...game.players].sort((a, b) => b.score - a.score)
  const winners = sorted.filter((p) => p.score === sorted[0]?.score)
  const reveal = (index: number) => ({
    delay: (sorted.length - 1 - index) * (final ? 0.12 : 0.08),
    duration: final ? 0.3 : 0.2,
    ease: 'easeOut' as const,
  })
  function celebrate() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void import('canvas-confetti').then(({ default: fire }) =>
        fire({
          particleCount: 140,
          spread: 110,
          origin: { y: 0.5 },
          colors: colors.slice(0, 6),
        }),
      )
    }
  }
  return (
    <>
      {final ? (
        <>
          <Trophy size={66} fill="#ffdc47" />
          <motion.h2
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={reveal(0)}
            onAnimationComplete={celebrate}
          >
            {winners.length === 1 ? winners[0].name + ' wins!' : 'It’s a tie!'}
          </motion.h2>
        </>
      ) : (
        <>
          <span className={a.badge}>
            Round {game.index + 1} of {game.total}
          </span>
          <h2>Leaderboard</h2>
        </>
      )}
      <div className={s.scores} data-final={final}>
        {sorted.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={reveal(i)}
            className={s.score}
            data-top={p.score === sorted[0].score}
          >
            <span>#{1 + sorted.findIndex((x) => x.score === p.score)}</span>
            <Seat player={p} />
            <span className={s.name}>{p.name}</span>
            {p.earned !== undefined && <span>+{p.earned}</span>}
            <strong>{p.score}</strong>
          </motion.div>
        ))}
      </div>
      {final && (
        <>
          <Button className={a.primary} onPress={() => act({ type: 'replay' })}>
            <RotateCcw />
            Play again
          </Button>
          <Exit game={game} act={act} />
        </>
      )}
    </>
  )
}
export default function Room({
  host,
  code,
  name,
}: {
  host: boolean
  code: string
  name: string
}) {
  const { game, closed, join, error, joining, online, act, offset } = useRoom(
    code,
    host,
    name,
  )
  const phase = game?.phase
  const roundScores = useRoundScores(game, offset)
  useEffect(() => {
    if (phase === 'winners') tone([440, 554, 660, 880, 1108, 1320])
    else if (phase === 'reveal') tone([523, 659, 784, 1046])
    else if (phase === 'guessing' || phase === 'writing') tone([523, 784])
  }, [phase])
  if (closed)
    return (
      <section className={a.panel}>
        <h3>{closed}</h3>
        <Button className={a.primary} onPress={home}>
          Back to menu
        </Button>
      </section>
    )
  if (!game)
    return host ? (
      <h3>Connecting…</h3>
    ) : (
      <Join
        {...{
          code,
          name,
          onJoin: join,
          problem: error,
          busy: joining || !online,
        }}
      />
    )
  const controls: Controls = {
    game,
    act: (action) => {
      tone()
      act(action)
    },
  }
  const me = roundScores?.find((p) => p.id === game.me)
  return (
    <div className={s.room}>
      {me && (
        <div className={s.identity}>
          <Seat player={me} />
          {me.name} · {me.score} pts
        </div>
      )}
      {(!online || error) && (
        <p role="alert">{!online ? 'Reconnecting…' : error}</p>
      )}
      {/* A new step resets local form state. Keep the guesses screen mounted
          through reveal so the target appears over the existing markers. */}
      <motion.section
        className={s.board}
        key={phase === 'reveal' ? game.step - 1 : game.step}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {phase === 'lobby' ? (
          <Lobby code={code} {...controls} />
        ) : phase === 'writing' ? (
          <Writing {...controls} />
        ) : phase === 'winners' || phase === 'leaderboard' ? (
          <Scores {...controls} />
        ) : (
          <Guessing offset={offset} roundScores={roundScores} {...controls} />
        )}
        {phase === 'reveal' && me?.earned !== undefined && (
          <strong>
            You earned {me.earned} {me.earned === 1 ? 'point' : 'points'}!
          </strong>
        )}
        {host && game.deadline !== null && phase !== 'guessing' && (
          <Button className={a.link} onPress={() => act({ type: 'skip' })}>
            Continue
            <ChevronRight />
          </Button>
        )}
      </motion.section>
      {!host && phase === 'writing' && !game.prompt && (
        <p className={s.hint}>
          <Eye />
          Watch the main screen
        </p>
      )}
    </div>
  )
}
