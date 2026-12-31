import { useState } from 'react'
import { Button, Form, TextField, Input, Label } from 'react-aria-components'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { tone } from './sound'
import { codeSchema, nameSchema } from './protocol'
import s from './App.module.css'
export type Route = { path: string; name?: string }
export function navigate(path: string, name?: string) {
  // pushState doesn't fire popstate. Notify App immediately and pass the
  // nickname in memory so it stays out of the URL and browser history.
  history.pushState(null, '', path)
  window.dispatchEvent(new CustomEvent('navigate', { detail: { path, name } }))
}
export function home() {
  navigate('/')
}

export function Join({
  code,
  name = '',
  onJoin,
  problem,
  busy,
}: {
  code?: string
  name?: string
  onJoin?: (n: string) => void
  problem?: string
  busy?: boolean
}) {
  const [room, setRoom] = useState(code ?? '')
  const [player, setPlayer] = useState(name)
  const [error, setError] = useState('')
  return (
    <section className={s.panel}>
      <h2>Join a game</h2>
      <Form
        className={s.stack}
        onSubmit={(event) => {
          event.preventDefault()
          const c = codeSchema.safeParse(room),
            p = nameSchema.safeParse(player)
          if (!c.success || !p.success) {
            setError(
              !c.success
                ? 'Enter a four-letter room code.'
                : 'Enter your name.',
            )
            return
          }
          setError('')
          tone()
          if (onJoin) onJoin(p.data)
          else navigate('/play/' + c.data, p.data)
        }}
      >
        {code ? (
          <p className={s.badge}>Room {code}</p>
        ) : (
          <TextField
            className={s.field}
            value={room}
            onChange={(v) => setRoom(v.toUpperCase())}
          >
            <Label>Room code</Label>
            <Input
              autoFocus
              maxLength={4}
              placeholder="ABCD"
              autoComplete="off"
            />
          </TextField>
        )}
        <TextField className={s.field} value={player} onChange={setPlayer}>
          <Label>Your name</Label>
          <Input
            autoFocus={!!code}
            placeholder="Nickname"
            maxLength={16}
            autoComplete="off"
          />
        </TextField>
        {(error || problem) && <p role="alert">{error || problem}</p>}
        <Button type="submit" className={s.primary} isDisabled={busy}>
          {busy ? 'Connecting…' : 'Join room'}
          <ArrowRight />
        </Button>
        <Button className={s.link} onPress={home}>
          <ArrowLeft />
          Back to menu
        </Button>
      </Form>
    </section>
  )
}
