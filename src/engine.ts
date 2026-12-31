import { z } from "zod";
import {
  MAX,
  MIN,
  REVEAL_MS,
  SCORE_DISTANCE,
  member,
  phase,
  dial,
  pair,
  clueSchema,
  type Action,
  type Phase,
  type View,
} from "./protocol";

const scales: [string, string][] = [
  ["Hot", "Cold"],
  ["Dictatorship", "Democracy"],
  ["Wizard", "Not a wizard"],
  ["Overrated", "Underrated"],
  ["Scary", "Comforting"],
  ["Fancy", "Casual"],
  ["Villain", "Hero"],
  ["Quiet", "Loud"],
  ["Normal pet", "Weird pet"],
  ["Smells awful", "Smells great"],
  ["Tiny", "Huge"],
  ["Bad first date", "Great first date"],
  ["Useless", "Essential"],
  ["Sweet", "Salty"],
  ["Chaotic", "Organized"],
  ["Cheap", "Expensive"],
  ["Needs ketchup", "Ruined by ketchup"],
  ["Easy to draw", "Hard to draw"],
  ["Inside joke", "Universal joke"],
  ["Itchy", "Soft"],
  ["Bad gift", "Perfect gift"],
  ["Boring", "Thrilling"],
  ["Introvert", "Extrovert"],
  ["Undercooked", "Burnt"],
  ["Forgettable", "Iconic"],
  ["Ordinary", "Magical"],
  ["Slow", "Fast"],
  ["Safe", "Dangerous"],
  ["Snack", "Meal"],
  ["Old school", "Futuristic"],
  ["Easy to hide", "Hard to hide"],
  ["Deeply uncool", "Cool"],
  ["Morning", "Midnight"],
  ["Genius", "Ridiculous"],
  ["Bad superpower", "Great superpower"],
  ["Serious", "Silly"],
  ["Bad roommate", "Great roommate"],
  ["Summer", "Winter"],
  ["Lucky", "Unlucky"],
  ["Fragile", "Indestructible"],
  ["Dry", "Wet"],
  ["Relaxing", "Stressful"],
  ["Ugly", "Beautiful"],
  ["Belongs on pizza", "Banned from pizza"],
  ["Believable", "Impossible"],
  ["Movie title", "Band name"],
  ["Rare", "Common"],
  ["Healthy", "Unhealthy"],
  ["Easy to spell", "Hard to spell"],
  ["Good karaoke", "Bad karaoke"],
  ["Crunchy", "Chewy"],
  ["Better alone", "Better in a group"],
  ["Whisper it", "Shout it"],
  ["Pet name", "Baby name"],
  ["Worth the wait", "Waste of time"],
  ["Smooth", "Bumpy"],
  ["Bad hiding spot", "Great hiding spot"],
  ["Mild", "Spicy"],
  ["Made by nature", "Made by humans"],
  ["Awkward", "Charming"],
  ["Fits in a pocket", "Needs a truck"],
  ["City", "Countryside"],
  ["Bad tattoo", "Great tattoo"],
  ["Predictable", "Surprising"],
  ["Better fresh", "Better reheated"],
  ["Easy to clean", "Hard to clean"],
  ["Cat energy", "Dog energy"],
  ["Totally normal", "Totally bizarre"],
  ["One-time use", "Lasts forever"],
  ["Bad alibi", "Perfect alibi"],
  ["Skill", "Luck"],
  ["Fun to watch", "Fun to do"],
  ["Museum piece", "Yard sale find"],
  ["Easy to mime", "Hard to mime"],
  ["Needs a sequel", "One was enough"],
  ["Breakfast", "Dessert"],
  ["Send a text", "Call a meeting"],
  ["Sinks", "Floats"],
  ["Fun hobby", "Dreaded chore"],
  ["Easy to share", "Hard to share"],
  ["Bad disguise", "Great disguise"],
  ["Blends in", "Stands out"],
  ["Eat with a fork", "Eat with a spoon"],
  ["Minor annoyance", "Dealbreaker"],
  ["Bendy", "Rigid"],
  ["Road trip", "Staycation"],
  ["Terrible mascot", "Perfect mascot"],
  ["Plan ahead", "Wing it"],
  ["Better in books", "Better on screen"],
  ["Barely a workout", "Full-body workout"],
  ["Keep it secret", "Tell everyone"],
  ["Bad ice cream", "Great ice cream"],
  ["Easy to juggle", "Hard to juggle"],
  ["Team player", "Lone wolf"],
  ["Trash", "Treasure"],
  ["Needs a manual", "Self-explanatory"],
  ["Lullaby", "Fight song"],
  ["Rent it", "Buy it"],
  ["Dream vacation", "Survival test"],
];
const round = z.object({
  author: z.uuid(),
  scale: pair,
  target: dial,
  clue: clueSchema.optional(),
  guesses: z.record(z.uuid(), dial),
  points: z.record(z.uuid(), z.int()),
});
// Private room snapshot. Only project() builds the view sent to a client.
export const gameSchema = z.object({
  host: z.uuid(),
  phase,
  step: z.int(),
  index: z.int(),
  deadline: z.number().nullable(),
  finalScores: z.array(member).optional(),
  players: z.array(member.extend({ token: z.uuid() })),
  rounds: z.array(round),
});
export type Game = z.infer<typeof gameSchema>;
export function newGame(): Game {
  return {
    host: crypto.randomUUID(),
    phase: "lobby",
    step: 0,
    index: 0,
    deadline: null,
    players: [],
    rounds: [],
  };
}
export function join(g: Game, name: string) {
  if (g.phase !== "lobby")
    return "This game is in progress. Join when the lobby reopens.";
  if (g.players.length >= MAX) return "This room is full.";
  if (g.players.some((p) => p.name.toLowerCase() === name.toLowerCase()))
    return "That name is taken. Try another.";
  // Reuse gaps so existing players keep their marker number and color.
  let seat = 0;
  while (g.players.some((p) => p.seat === seat)) seat++;
  const player = {
    id: crypto.randomUUID(),
    name,
    score: 0,
    seat,
    token: crypto.randomUUID(),
  };
  g.players.push(player);
  return player;
}
function shuffle<T>(values: T[]) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
// Milliseconds. Phases omitted here wait for an action from a player or host.
const durations: Partial<Record<Phase, number>> = {
  intro: 3000,
  guessing: 30000,
  guesses: 3200,
  reveal: REVEAL_MS,
  leaderboard: 6000,
};
function enter(g: Game, next: Phase, now: number) {
  g.phase = next;
  // The round index resets on replay. The step keeps increasing so delayed
  // actions from a previous match can never apply to the new one.
  g.step++;
  const delay = durations[next];
  g.deadline = delay ? now + delay : null;
}
function reset(g: Game, now: number) {
  g.finalScores = undefined;
  g.players.forEach((p) => (p.score = 0));
  g.rounds = [];
  g.index = 0;
  enter(g, "lobby", now);
}
export function scoreGuess(guess: number, target: number) {
  const d = Math.abs(guess - target);
  if (d <= SCORE_DISTANCE[4]) return 4;
  if (d <= SCORE_DISTANCE[3]) return 3;
  if (d <= SCORE_DISTANCE[2]) return 2;
  return 0;
}
// Both the room alarm and incoming messages can notice an expired deadline.
// Move one phase at a time and give the next screen its full duration.
export function advance(g: Game, now: number) {
  if (g.deadline === null || now < g.deadline) return false;
  const r = g.rounds[g.index];
  switch (g.phase) {
    case "intro":
      enter(g, "guessing", now);
      break;
    case "guessing":
      enter(g, "guesses", now);
      break;
    case "guesses": {
      // Award points as the target becomes public. Updating totals earlier
      // would give away how close each guess was during the suspense screen.
      let sum = 0;
      for (const [id, value] of Object.entries(r.guesses)) {
        r.points[id] = scoreGuess(value, r.target);
        sum += r.points[id];
      }
      r.points[r.author] = sum;
      for (const p of g.players) p.score += r.points[p.id] ?? 0;
      enter(g, "reveal", now);
      break;
    }
    case "reveal":
    case "leaderboard":
      if (g.index + 1 === g.rounds.length) {
        // Preserve the standings even if a winner leaves before replay.
        g.finalScores = g.players.map((p) => member.parse(p));
        enter(g, "winners", now);
      } else if (g.phase === "reveal") {
        enter(g, "leaderboard", now);
      } else {
        g.index++;
        enter(g, "intro", now);
      }
      break;
    default:
      return false;
  }
  return true;
}
// The server advances expired deadlines and checks the step before calling act.
// Success mutates the room in place. A rejected action returns an error string.
export function act(
  g: Game,
  id: string,
  a: Action,
  now: number,
  online: Set<string>,
) {
  const player = g.players.find((p) => p.id === id);
  const host = id === "host";
  if (a.type === "start" && host && g.phase === "lobby") {
    if (g.players.length < MIN || g.players.some((p) => !online.has(p.id)))
      return "You need at least three players and everyone connected.";
    // Allocate every round up front so everyone can write at once. During
    // writing, look up a prompt by author. The index is for playback order.
    const deck = shuffle(scales);
    g.rounds = shuffle(g.players).map((p, i) => ({
      author: p.id,
      scale: deck[i],
      target: Math.floor(Math.random() * 101),
      guesses: {},
      points: {},
    }));
    enter(g, "writing", now);
  } else if (a.type === "clue" && player && g.phase === "writing") {
    const own = g.rounds.find((r) => r.author === id);
    if (!own || own.clue) return "Clue already submitted.";
    own.clue = a.clue;
    if (g.rounds.every((r) => r.clue)) enter(g, "intro", now);
  } else if (a.type === "undo" && player && g.phase === "writing") {
    const own = g.rounds.find((r) => r.author === id);
    if (!own?.clue) return "No clue to undo.";
    delete own.clue;
  } else if (a.type === "guess" && player && g.phase === "guessing") {
    const r = g.rounds[g.index];
    if (id === r.author || r.guesses[id] !== undefined)
      return "You can’t guess again.";
    r.guesses[id] = a.value;
    if (Object.keys(r.guesses).length === g.players.length - 1)
      enter(g, "guesses", now);
  } else if (a.type === "undo" && player && g.phase === "guessing") {
    const r = g.rounds[g.index];
    if (r.guesses[id] === undefined) return "No guess to undo.";
    delete r.guesses[id];
  } else if (
    a.type === "skip" &&
    host &&
    g.deadline !== null &&
    g.phase !== "guessing"
  ) {
    // Use the same transition as the alarm so skipping still runs scoring.
    g.deadline = now;
    advance(g, now);
  } else if (a.type === "replay" && (host || player) && g.phase === "winners") {
    reset(g, now);
  } else if (
    (a.type === "remove" &&
      host &&
      (g.phase === "lobby" || g.phase === "writing")) ||
    (a.type === "exit" &&
      player &&
      (g.phase === "lobby" || g.phase === "winners"))
  ) {
    const leaving = a.type === "remove" ? a.id : id;
    g.players = g.players.filter((p) => p.id !== leaving);
    g.rounds = g.rounds.filter((r) => r.author !== leaving);
    if (g.phase === "writing") {
      if (g.players.length < MIN) reset(g, now);
      else if (g.rounds.every((r) => r.clue)) enter(g, "intro", now);
    }
  } else return "That action isn’t available right now.";
}

// Build each recipient's view from explicitly selected fields. Spreading
// stored players or rounds here could expose tokens or future answers.
export function project(g: Game, id: string, online: Set<string>): View {
  const r = g.rounds[g.index];
  const writing = g.phase === "writing";
  const own = writing ? g.rounds.find((x) => x.author === id) : undefined;
  const revealed = ["reveal", "leaderboard", "winners"].includes(g.phase);
  const visible = !!r && !writing && g.phase !== "winners";
  return {
    phase: g.phase,
    me: id,
    step: g.step,
    index: g.index,
    total: g.rounds.length,
    deadline: g.deadline,
    ownClue: own?.clue,
    ownGuess: g.phase === "guessing" ? r.guesses[id] : undefined,
    players: (g.finalScores ?? g.players).map(({ id, name, seat, score }) => ({
      id,
      name,
      seat,
      score,
      online: online.has(id),
      ready: writing
        ? !!g.rounds.find((x) => x.author === id)?.clue
        : visible && r.guesses[id] !== undefined,
      // Zero is a valid guess. Undefined hides a value or marks a timeout.
      guess:
        visible && (revealed || g.phase === "guesses")
          ? r.guesses[id]
          : undefined,
      earned: visible && revealed ? (r.points[id] ?? 0) : undefined,
    })),
    prompt:
      own && !own.clue ? { scale: own.scale, target: own.target } : undefined,
    round: visible
      ? {
          author: r.author,
          scale: r.scale,
          clue: r.clue!,
          target: revealed ? r.target : undefined,
        }
      : undefined,
  };
}
