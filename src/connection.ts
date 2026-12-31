import { useEffect, useRef, useState } from 'react'
import {
  decode,
  fromServer,
  type Action,
  type RequestMessage,
  type View,
} from './protocol'
import { z } from 'zod'

export function useRoom(code: string, host: boolean, initialName: string) {
  const [game, setGame] = useState<View>()
  const [online, setOnline] = useState(false)
  const [offset, setOffset] = useState(0)
  const [closed, setClosed] = useState('')
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(!!initialName)
  const socket = useRef<WebSocket | null>(null)
  const pending = useRef(initialName)
  function send(data: RequestMessage) {
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify(data))
    else setError('Reconnecting… Try again in a moment.')
  }
  useEffect(() => {
    // Host access persists across visits. Each player tab keeps its own
    // identity through reloads so one browser can run several controllers.
    const store = host ? localStorage : sessionStorage
    const key = (host ? 'host:' : 'play:') + code
    let stopped = false,
      retry = 0,
      timer: number,
      watch: number
    function connect() {
      if (stopped) return
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') +
          location.host +
          '/api/rooms/' +
          code,
      )
      socket.current = ws
      let last = Date.now()
      // A phone can lose its connection while the browser still reports OPEN.
      // Sync elicits a state reply. Silence triggers the normal reconnect path.
      watch = window.setInterval(() => {
        if (Date.now() - last > 28000) ws.close()
        else if (ws.readyState === WebSocket.OPEN && store.getItem(key))
          send({ type: 'sync' })
      }, 10000)
      ws.onmessage = (event) => {
        if (stopped) return
        last = Date.now()
        const result = decode(fromServer, event.data)
        if (!result.success) {
          setError('Unexpected server response. Refresh to retry.')
          return
        }
        const msg = result.data
        switch (msg.type) {
          case 'welcome': {
            retry = 0
            // A saved token takes priority over the name from the join form.
            // Reconnecting with the name would request a second seat.
            const token = z.uuid().safeParse(store.getItem(key))
            if (token.success) send({ type: 'resume', token: token.data })
            else if (host) {
              setClosed('Open this room on the device that created it.')
              stopped = true
              ws.close()
            } else {
              setOnline(true)
              if (pending.current) send({ type: 'join', name: pending.current })
            }
            break
          }
          case 'joined':
            store.setItem(key, msg.token)
            pending.current = ''
            break
          case 'closed':
            // The server ended this session. A transport disconnect alone
            // keeps the token and lets onclose schedule another attempt.
            store.removeItem(key)
            stopped = true
            setClosed(msg.message)
            ws.close()
            break
          case 'error':
            setError(msg.message)
            setJoining(false)
            pending.current = ''
            break
          case 'state':
            setGame(msg.view)
            // Approximate server time as Date.now() + offset for the countdown.
            // The server decides whether a guess arrived before the deadline.
            setOffset(msg.now - Date.now())
            setOnline(true)
            setJoining(false)
            setError('')
            break
        }
      }
      ws.onclose = () => {
        clearInterval(watch)
        if (stopped) return
        setOnline(false)
        timer = window.setTimeout(connect, Math.min(500 * 2 ** retry++, 6000))
      }
    }
    function resume() {
      if (socket.current?.readyState === WebSocket.OPEN && store.getItem(key))
        send({ type: 'sync' })
    }
    connect()
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      stopped = true
      clearTimeout(timer)
      clearInterval(watch)
      socket.current?.close()
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [host, code])
  return {
    game,
    closed,
    error,
    online,
    joining,
    offset,
    join(name: string) {
      setError('')
      pending.current = name
      setJoining(true)
      send({ type: 'join', name })
    },
    act(action: Action) {
      if (game) send({ type: 'act', step: game.step, action })
    },
  }
}
