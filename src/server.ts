import { DurableObject } from 'cloudflare:workers'
import { z } from 'zod'
import {
  act,
  advance,
  gameSchema,
  join,
  newGame,
  project,
  type Game,
} from './engine'
import {
  codeSchema,
  fromClient,
  decode,
  type ResponseMessage,
} from './protocol'

type Env = { ROOMS: DurableObjectNamespace<GameRoom> }
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const idleLimit = 6 * 60 * 60 * 1000

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url)
    const origin = req.headers.get('Origin')
    if (origin && origin !== url.origin)
      return new Response('Forbidden', { status: 403 })
    if (url.pathname === '/api/create' && req.method === 'POST') {
      // A code always routes to the same object. Only create() can claim
      // an unused code, so a collision just means trying another one.
      for (let i = 0; i < 8; i++) {
        const code = Array.from(
          crypto.getRandomValues(new Uint8Array(4)),
          (b) => alphabet[b % alphabet.length],
        ).join('')
        const room = env.ROOMS.getByName(code)
        const token = await room.create()
        if (token)
          return Response.json(
            { code, token },
            { headers: { 'Cache-Control': 'no-store' } },
          )
      }
      return new Response('Try again', { status: 503 })
    }
    const parsed = codeSchema.safeParse(
      url.pathname.match(/^\/api\/rooms\/([A-Z]{4})$/)?.[1],
    )
    if (
      parsed.success &&
      req.headers.get('Upgrade')?.toLowerCase() === 'websocket'
    ) {
      return env.ROOMS.getByName(parsed.data).fetch(req)
    }
    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>

function send(ws: WebSocket, data: ResponseMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data))
}
function close(ws: WebSocket, message: string) {
  send(ws, { type: 'closed', message })
  ws.close(4001, 'Session ended')
}
// Socket attachments survive Durable Object hibernation. A new socket starts
// anonymous and gets its identity only after a successful join or resume.
function identity(ws: WebSocket) {
  return z.string().nullable().parse(ws.deserializeAttachment())
}
export class GameRoom extends DurableObject<Env> {
  private read() {
    const stored = this.ctx.storage.kv.get('game')
    return stored ? gameSchema.parse(stored) : null
  }
  private save(game: Game) {
    this.ctx.storage.kv.put('game', game)
    // One alarm serves two purposes. Timed phases schedule a transition.
    // Otherwise the room expires six hours after the last save.
    return this.ctx.storage.setAlarm(game.deadline ?? Date.now() + idleLimit)
  }
  async create() {
    if (this.read()) return null
    const g = newGame()
    await this.save(g)
    return g.host
  }
  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(null)
    if (!this.read())
      close(server, 'Room not found. Check the code and try again.')
    else send(server, { type: 'welcome' })
    return new Response(null, { status: 101, webSocket: client })
  }
  private sessions() {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, id: identity(ws) }))
  }
  private publish(g: Game) {
    const sessions = this.sessions()
    // Presence comes from live sockets. A disconnect leaves the player's
    // seat and submissions intact so another socket can resume the session.
    const online = new Set(sessions.map((s) => s.id ?? ''))
    for (const { ws, id } of sessions) {
      if (!id) continue
      if (id !== 'host' && !g.players.some((p) => p.id === id))
        close(ws, 'You left the room.')
      else
        send(ws, {
          type: 'state',
          now: Date.now(),
          view: project(g, id, online),
        })
    }
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const g = this.read()
    if (!g) return close(ws, 'Room expired.')
    const error = (message: string) => send(ws, { type: 'error', message })
    const result = typeof raw === 'string' && decode(fromClient, raw)
    if (!result || !result.success) return error('Invalid message.')
    const msg = result.data
    const id = identity(ws)
    const now = Date.now()
    // An alarm can run late. Close an expired phase before checking the
    // incoming step so a guess received at the deadline cannot slip through.
    if (advance(g, now)) {
      await this.save(g)
      this.publish(g)
    }
    if (msg.type === 'resume' && !id) {
      const owner =
        g.host === msg.token
          ? 'host'
          : g.players.find((p) => p.token === msg.token)?.id
      if (!owner) return close(ws, 'Session expired. Please rejoin.')
      ws.serializeAttachment(owner)
    } else if (msg.type === 'join' && !id) {
      const player = join(g, msg.name)
      if (typeof player === 'string') return error(player)
      ws.serializeAttachment(player.id)
      await this.save(g)
      send(ws, { type: 'joined', token: player.token })
    } else if (msg.type === 'act' && id) {
      // Resynchronize a stale client without applying its action twice.
      if (msg.step !== g.step) return this.publish(g)
      if (id === 'host' && msg.action.type === 'exit') {
        await this.destroy()
        return
      }
      const failure = act(
        g,
        id,
        msg.action,
        now,
        new Set(this.sessions().map((s) => s.id ?? '')),
      )
      if (failure) return error(failure)
      await this.save(g)
    } else if (msg.type === 'sync' && id) {
      send(ws, {
        type: 'state',
        now,
        view: project(g, id, new Set(this.sessions().map((s) => s.id ?? ''))),
      })
      return
    } else return error('Please reconnect.')
    this.publish(g)
  }
  webSocketClose(ws: WebSocket) {
    ws.close()
    const g = this.read()
    if (g) this.publish(g)
  }
  webSocketError(ws: WebSocket) {
    this.webSocketClose(ws)
  }
  private async destroy() {
    for (const ws of this.ctx.getWebSockets())
      close(ws, 'This room has closed.')
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }
  async alarm() {
    const g = this.read()
    if (!g) return
    if (g.deadline === null) return this.destroy()
    const changed = advance(g, Date.now())
    await this.save(g)
    if (changed) this.publish(g)
  }
}
