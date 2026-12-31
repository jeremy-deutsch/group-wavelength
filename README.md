# Dial Pals

A browser party game for one shared display and 3–12 players. Everyone writes a clue for a private dial, then guesses each other’s clues. No account or external database is required.

## Run locally

Use Node.js 22.19+ or a newer supported release and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open the printed URL, normally http://127.0.0.1:5173, and choose **Host a game**. Click **Open player tab** three times and enter a different name in each tab. The host controls the lobby and does not take a player slot. A player can reload in the same tab. Do not duplicate an existing player tab, since browsers may copy its session.

The development server listens on this computer only. An invite containing 127.0.0.1 or localhost will point back to the device scanning it.

## Play on phones

The project includes the Cloudflare CLI (`cf`). Sign in once with your Cloudflare account, even if you previously signed in with Wrangler. Check the Worker name (`dial-pals`) in [cloudflare.config.ts](cloudflare.config.ts) before publishing.

```sh
pnpm exec cf auth login
pnpm run deploy
```

The deploy script type-checks the project, builds it with Vite and publishes the result using `cf deploy --prebuilt`. Cloudflare sets up SQLite storage for the `GameRoom` Durable Object on the first deploy. Run `pnpm run deploy` again to publish updates. To check the build without publishing, run `pnpm run deploy --dry-run`.

Open the resulting HTTPS URL on the shared display. Each phone can scan the lobby QR code, open a copied invite, or visit the same site and choose **Join a game**. People can join and leave in the lobby. If a player disconnects before submitting a clue, the host can remove them. Dropping below three players during writing returns everyone to the lobby.

## Rules and defaults

- Each player gets a distinct pair from a deck of 100 scales and a random target from 0 to 100. The interface shows a needle.
- After all clues are submitted, the game presents them in shuffled order. Only the other players guess. Drag or tap the dial, or focus it and use the arrow keys. Lock in within 30 seconds.
- While others are still answering, tap **Undo clue** or **Undo guess** to edit your answer and submit it again. Undo keeps the original timer running. A guess left unlocked when time runs out earns zero.
- A guess up to 3, 9 or 15 units away earns 4, 3 or 2 points respectively. Larger misses and unsubmitted guesses earn zero. The author gets the sum of the guessers’ points.
- The room advances on server deadlines. The host can advance presentation screens early. Equal top scores share the win. Play again clears scores and clues and brings the room back to the lobby.
- The host can end a room. Idle rooms expire after six hours. Host access is stored in local storage on the creating browser. Player tokens live in session storage for the current tab.

## Development

```sh
pnpm test
pnpm exec playwright install chromium
pnpm run test:e2e
pnpm run build
```

Set `CHROME_PATH` to use an existing Chromium executable. The browser tests run a full game with three isolated phone contexts and exercise a real timeout with twelve players.

- `src/engine.ts` owns phases, scoring, the scale deck and the per-client views.
- `src/protocol.ts` defines Zod schemas for messages and inputs.
- `src/server.ts` routes creation and WebSocket requests to a Durable Object per room. Storage holds the game snapshot. A single alarm advances the active deadline or expires an idle room.
- `src/connection.ts` manages the WebSocket and reconnects using React hooks.
- `src/Room.tsx` and `src/Dial.tsx` render host and phone views with React Aria Components, SVG, Motion, and CSS Modules.

This is designed for private groups. Anyone with the room code can join an open lobby. For a public launch, consider adding rate limits to room creation and joining, and review hosting usage limits.

### Follow a guess through the code

1. [Dial.tsx](src/Dial.tsx) converts pointer movement to a value from 0 to 100. [Room.tsx](src/Room.tsx) keeps that value on the phone until the player locks it in.
2. [connection.ts](src/connection.ts) sends the guess with the current `step`. The room increments `step` on each phase change, including replay. Several players can submit during the same step.
3. [server.ts](src/server.ts) identifies the player from the socket and checks the deadline before accepting the step. A delayed guess from an earlier screen triggers a fresh view and leaves the current round untouched.
4. [engine.ts](src/engine.ts) records the guess in `act`. The last guess or the deadline moves the room to `guesses`. The next transition awards points and enters `reveal`.

When adding a field, decide who should see it and when. The server stores the full `Game` and calls `project` separately for each connection. The [protocol](src/protocol.ts) describes each resulting `View`.

| Phase | What each device receives |
| --- | --- |
| `writing` | Everyone sees submission status. Each writer also gets their own scale and target until they submit. |
| `intro` and `guessing` | Everyone sees the current scale, clue, author and submission status. Guess positions and the target stay private. |
| `guesses` | Submitted positions appear. Scores still reflect the previous round. |
| `reveal` and `leaderboard` | The target, points earned and updated totals become available. |
