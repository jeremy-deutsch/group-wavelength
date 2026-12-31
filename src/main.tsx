import { useEffect, useState, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from 'react-aria-components'
import {
  ArrowRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  CircleHelp,
  Clock3,
  Users,
  Monitor,
  Smartphone,
  X,
  Target,
  MessageCircle,
  Trophy,
} from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { Logo, Pals, Sky } from './Art'
import { soundOn, tone } from './sound'
import { created } from './protocol'
import { Join, navigate, type Route } from './Join'
const Room = lazy(() => import('./Room'))
import '@fontsource/lilita-one/latin.css'
import '@fontsource-variable/nunito'
import s from './App.module.css'

function Tools() {
  const [audio, setAudio] = useState(soundOn)
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  return (
    <header className={s.tools}>
      <DialogTrigger>
        <Button className={s.help}>
          <CircleHelp /> How to play
        </Button>
        <ModalOverlay isDismissable className={s.overlay}>
          <Modal className={s.modal}>
            <Dialog className={s.dialog}>
              {({ close }) => (
                <>
                  <Button
                    aria-label="Close"
                    className={s.close}
                    onPress={close}
                  >
                    <X />
                  </Button>
                  <Heading slot="title">How to play</Heading>
                  {[
                    [
                      Monitor,
                      'Gather your pals',
                      'Host on a screen everyone can see. Each of the 3–12 players joins on their phone with the room code or QR code.',
                    ],
                    [
                      MessageCircle,
                      'Write a clue',
                      'Look at your secret dial. If it points near Cold on a Hot to Cold scale, you might write “iced tea”. Everyone writes at once.',
                    ],
                    [
                      Target,
                      'Read their mind',
                      'Each clue gets a turn. Everyone except the writer has 30 seconds to match the hidden needle. Drag and lock in your guess.',
                    ],
                    [
                      Trophy,
                      'Score together',
                      'Earn 4, 3, 2 or 0 points based on distance. The writer earns the sum of everyone’s points. Highest total after the last clue wins.',
                    ],
                  ].map(([Icon, title, copy]) => (
                    <div className={s.rule} key={String(title)}>
                      <Icon />
                      <div>
                        <strong>{String(title)}</strong>
                        <p>{String(copy)}</p>
                      </div>
                    </div>
                  ))}
                  <Button className={s.primary} onPress={close}>
                    Got it!
                  </Button>
                </>
              )}
            </Dialog>
          </Modal>
        </ModalOverlay>
      </DialogTrigger>
      <div className={s.row}>
        <Button
          className={s.circle}
          aria-label={audio ? 'Mute sound' : 'Turn on sound'}
          onPress={() => {
            localStorage.setItem('sound', audio ? 'off' : 'on')
            setAudio(!audio)
            tone()
          }}
        >
          {audio ? <Volume2 /> : <VolumeX />}
        </Button>
        {document.fullscreenEnabled && (
          <Button
            className={s.circle}
            aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            onPress={() => {
              void (
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              ).catch(() => {})
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </Button>
        )}
      </div>
    </header>
  )
}

function Menu() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function host() {
    setBusy(true)
    setError('')
    tone()
    try {
      const res = await fetch('/api/create', { method: 'POST' })
      const { token, code } = created.parse(await res.json())
      localStorage.setItem('host:' + code, token)
      navigate('/host/' + code)
    } catch {
      setError('Couldn’t create a room. Check your connection and try again.')
      setBusy(false)
    }
  }
  return (
    <motion.section
      data-enter
      className={s.menu}
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.42 }}
    >
      <Logo />
      <p className={s.tagline}>A mind-reading party game</p>
      <div className={s.buttons}>
        <Button className={s.primary} isDisabled={busy} onPress={host}>
          <Monitor />
          {busy ? 'Hosting…' : 'Host a game'}
          <ArrowRight />
        </Button>
        <Button
          className={s.secondary}
          isDisabled={busy}
          onPress={() => {
            tone()
            navigate('/join')
          }}
        >
          <Smartphone />
          Join a game
          <ArrowRight />
        </Button>
      </div>
      <div className={s.details}>
        <Users />
        3–12 players <i /> <Clock3 /> 5–15 min
      </div>
      {error && <p role="alert">{error}</p>}
      <Pals />
    </motion.section>
  )
}
function App() {
  const [route, setRoute] = useState<Route>({ path: location.pathname })
  useEffect(() => {
    const pop = () => setRoute({ path: location.pathname })
    const go = (e: Event) => setRoute((e as CustomEvent<Route>).detail)
    window.addEventListener('navigate', go)
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('navigate', go)
      window.removeEventListener('popstate', pop)
    }
  }, [])
  const match = route.path.match(/^\/(play|host)\/([a-z]{4})\/?$/i)
  const menu = !match && route.path !== '/join'
  return (
    <MotionConfig reducedMotion="user">
      <Sky home={menu} />
      <Tools />
      <main className={s.main}>
        {match ? (
          <Suspense fallback={<h3>Connecting…</h3>}>
            <Room
              key={route.path}
              code={match[2].toUpperCase()}
              host={match[1] === 'host'}
              name={route.name ?? ''}
            />
          </Suspense>
        ) : menu ? (
          <Menu />
        ) : (
          <Join />
        )}
      </main>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
