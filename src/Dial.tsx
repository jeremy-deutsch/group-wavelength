import { useRef, type PointerEvent } from 'react'
import { Slider, SliderTrack, SliderThumb } from 'react-aria-components'
import { motion } from 'motion/react'
import { MoveHorizontal } from 'lucide-react'
import { SCORE_DISTANCE, dial, type Person } from './protocol'
import { tone } from './sound'
import s from './Game.module.css'

export const colors = [
  '#ff7865',
  '#69e5c1',
  '#ffdd48',
  '#ff9ece',
  '#8ab3ff',
  '#ffa557',
  '#aff47e',
  '#80eef9',
  '#e9a2ff',
  '#e9f06a',
  '#ff909e',
  '#e2bf9a',
]
// The needle starts upright at (300, 300). Dial values 0, 50 and 100
// point left, up and right. SVG y increases downward.
const angle = (v: number) => v * 1.8 - 90
function point(v: number, r: number) {
  const rad = (angle(v) * Math.PI) / 180
  return [300 + r * Math.sin(rad), 300 - r * Math.cos(rad)]
}
function zone(target: number, width: number) {
  const a = point(Math.max(target - width, 0), 246),
    b = point(Math.min(target + width, 100), 246)
  return `M300 300L${a} A246 246 0 0 1 ${b}Z`
}
// Keep the marker tips at their exact values and spread overlapping labels along the rim.
function markers(players: Person[]) {
  const sorted = players
    .filter((p) => p.guess !== undefined)
    .sort((a, b) => a.guess! - b.guess!)
  // Labels need six dial units of clearance. Subtracting i * 6 turns that
  // spacing rule into a simple ordering rule. Merge out-of-order neighbors
  // at their weighted mean to center each cluster over its guesses.
  const groups: { count: number; mean: number }[] = []
  sorted.forEach((p, i) => {
    const group = { count: 1, mean: p.guess! - i * 6 }
    while (groups.length && groups.at(-1)!.mean > group.mean) {
      const prev = groups.pop()!
      group.mean =
        (prev.mean * prev.count + group.mean * group.count) /
        (prev.count + group.count)
      group.count += prev.count
    }
    groups.push(group)
  })
  // Reserve space for all gaps before adding them back. Two guesses at
  // 50 get labels at 47 and 53. Two at 0 get labels at 0 and 6.
  const positions = groups
    .flatMap((g) => Array<number>(g.count).fill(g.mean))
    .map(
      (v, i) => Math.min(100 - 6 * (sorted.length - 1), Math.max(0, v)) + i * 6,
    )
  return sorted.map((p, i) => ({ p, label: positions[i] }))
}
type Props = {
  scale: [string, string]
  waiting?: boolean
  target?: number
  players?: Person[]
  value?: number
  onChange?: (value: number) => void
}
export function Scale({
  scale,
  showArrow,
}: Pick<Props, 'scale'> & { showArrow?: boolean }) {
  return (
    <div className={s.scale} role="group" aria-label="Scale">
      <span>{scale[0]}</span>
      {showArrow && <MoveHorizontal aria-hidden="true" />}
      <span>{scale[1]}</span>
    </div>
  )
}
export function Dial({ scale, waiting, target, players, value, onChange }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const needle = value ?? target
  function drag(e: PointerEvent<SVGSVGElement>) {
    const el = svg.current!
    const box = el.getBoundingClientRect()
    // In the 600 × 334 viewBox the hub is 300 units from both top and left,
    // so both offsets scale with half the rendered width.
    const x = e.clientX - box.left - box.width / 2,
      y = box.top + box.width / 2 - e.clientY
    // Ignore jitter near the hub. Measure clockwise from vertical and clamp
    // drags below the baseline to the nearest end of the semicircle.
    if (Math.hypot(x, y) < box.width * 0.055) return
    const next = dial.parse(
      Math.round((Math.atan2(x, Math.max(0, y)) * 100) / Math.PI + 50),
    )
    if (next !== value) {
      if (Math.floor(next / 10) !== Math.floor((value ?? 50) / 10))
        tone([280 + next * 3])
      onChange?.(next)
    }
  }
  return (
    <div className={s.dial}>
      <svg
        viewBox="0 0 600 334"
        ref={svg}
        className={onChange ? s.interactive : undefined}
        aria-hidden={!!onChange}
        role="img"
        aria-label={
          target !== undefined
            ? `Needle ${target}% of the way from ${scale[0]} to ${scale[1]}`
            : waiting
              ? 'Dial, waiting for guesses'
              : 'Dial'
        }
        onPointerDown={
          onChange
            ? (e) => {
                if (e.isPrimary) {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  drag(e)
                }
              }
            : undefined
        }
        onPointerMove={
          onChange
            ? (e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e)
              }
            : undefined
        }
        stroke="#191727"
        strokeLinejoin="round"
        strokeWidth="6"
        fill="#fff9e9"
      >
        <path d="M36 309a264 264 0 0 1 528 0v9H36Z" fill="#191727" />
        <path d="M36 300a264 264 0 0 1 528 0v9H36Z" />
        <path d="M54 300a246 246 0 0 1 492 0Z" fill="#ffefcc" />
        {/* Draw widest first so each inner zone covers the center of the previous one. */}
        {players && target !== undefined && (
          <g className={s.zones} strokeWidth={3}>
            <path d={zone(target, SCORE_DISTANCE[2])} fill="#ff8f78" />
            <path d={zone(target, SCORE_DISTANCE[3])} fill="#ffda46" />
            <path d={zone(target, SCORE_DISTANCE[4])} fill="#62e0b2" />
          </g>
        )}
        {Array.from({ length: 51 }, (_, i) => (
          <path
            key={i}
            d={i % 5 ? 'M300 68v11' : 'M300 68v26'}
            strokeLinecap="round"
            strokeWidth={i % 5 ? 3 : 6}
            transform={`rotate(${angle(i * 2)} 300 300)`}
          />
        ))}
        {players &&
          markers(players).map(({ p, label }, i) => {
            const end = point(p.guess!, 242),
              labelPos = point(label, 275)
            return (
              <motion.g
                key={p.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: target === undefined ? i * 0.12 : 0 }}
              >
                <path
                  d={`M300 300L${end} L${labelPos}`}
                  strokeWidth="9"
                  fill="none"
                />
                <path
                  d={`M300 300L${end} L${labelPos}`}
                  strokeWidth="4"
                  fill="none"
                  stroke={colors[p.seat]}
                />
                <circle
                  cx={labelPos[0]}
                  cy={labelPos[1]}
                  r="21"
                  strokeWidth="5"
                  fill={colors[p.seat]}
                />
                <text
                  x={labelPos[0]}
                  y={labelPos[1] + 9}
                  textAnchor="middle"
                  stroke="none"
                  fill="#191727"
                  fontSize="25"
                  fontFamily="Lilita One"
                >
                  {p.seat + 1}
                </text>
              </motion.g>
            )
          })}
        {/* The hub doubles as the dot of the question mark. */}
        {waiting && (
          <g className={s.thinking}>
            <path
              d="M230 169C251 86 381 97 373 173C368 221 318 205 318 237A18 18 0 0 1 282 237C282 184 334 197 337 169C340 140 274 136 264 179A18 18 0 0 1 230 169Z"
              fill="#ff7163"
            />
            <path
              d="M248 155Q260 130 290 126"
              stroke="#fff9e9"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}
        {needle !== undefined && (
          <g transform={`rotate(${angle(needle)} 300 300)`}>
            <path
              className={players ? s.revealed : undefined}
              d="M283 300L296 74Q300 59 304 74L317 300Z"
              fill="#ff5758"
            />
          </g>
        )}
        <circle cx="300" cy="300" r="30" />
        <circle cx="300" cy="300" r="14" fill="#ffcc40" strokeWidth="5" />
      </svg>
      <Scale scale={scale} />
      {/* The SVG handles pointer input. The visually hidden slider exposes
          the same value to keyboards and screen readers. */}
      {onChange && (
        <Slider
          aria-label="Your guess"
          className={s.slider}
          value={value}
          onChange={(v) => onChange(dial.parse(v))}
          minValue={0}
          maxValue={100}
        >
          <SliderTrack>
            <SliderThumb />
          </SliderTrack>
        </Slider>
      )}
    </div>
  )
}
