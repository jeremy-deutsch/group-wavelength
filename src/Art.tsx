import s from './Art.module.css'

const ink = '#191727',
  paper = '#fff9e9'
export function Logo() {
  return (
    <h1 className={s.logo} aria-label="Dial Pals">
      <svg
        viewBox="0 0 760 330"
        aria-hidden="true"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <g stroke={ink} strokeWidth="8" fill={paper}>
          <path d="M196 190a184 174 0 1 1 368 0Z" />
          <path fill="#63e2c1" d="M214 191a166 156 0 0 1 83-135l83 135Z" />
          <path fill="#ffda43" d="M297 56a166 156 0 0 1 166 0l-83 135Z" />
          <path fill="#ff7462" d="M463 56a166 156 0 0 1 83 135H380Z" />
          {Array.from({ length: 13 }, (_, i) => (
            <path
              strokeWidth="6"
              key={i}
              d={i % 2 ? 'M380 49v10' : 'M380 49v18'}
              transform={`rotate(${(i - 6) * 12} 380 191)`}
            />
          ))}
          <g className={s.pointer}>
            <path fill="#ff5959" d="M364 184L376 9Q380 -3 384 9L397 184Z" />
          </g>
          <circle cx="380" cy="179" r="29" fill={ink} />
          <path
            d="M170 86l-33-27M151 123l-40-8M590 86l33-27M609 123l40-8"
            strokeWidth="10"
          />
        </g>
        <g transform="rotate(-4 380 225)">
          <defs>
            <g
              id="titleLetters"
              fontFamily="Lilita One"
              fontSize="175"
              letterSpacing="-5"
              textAnchor="middle"
            >
              <text
                x="380"
                y="275"
                textLength="706"
                lengthAdjust="spacingAndGlyphs"
              >
                DIAL PALS
              </text>
            </g>
          </defs>
          <use
            href="#titleLetters"
            stroke={ink}
            strokeWidth="24"
            transform="translate(0 15)"
          />
          <use href="#titleLetters" stroke={ink} strokeWidth="24" />
          <use href="#titleLetters" fill="#ffaf61" transform="translate(0 7)" />
          <use href="#titleLetters" fill={paper} />
        </g>
      </svg>
    </h1>
  )
}
function Glove() {
  return (
    <g
      fill={paper}
      stroke={ink}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M26 124c-11 0-22-10-20-18 1-5 7-6 11-2-8-6-12-14-7-18 5-5 12 3 16 8-4-10-5-20 2-21 8-1 8 11 10 19 4-6 10-8 13-4 6 7-3 15-3 21 1 10-6 14-11 16Z" />
      <path d="M35 108q-2-10 6-18M18 104l4 2" fill="none" strokeWidth="3" />
      <rect
        x="22"
        y="118"
        height="12"
        width="27"
        rx="6"
        transform="rotate(-21 35 124)"
      />
    </g>
  )
}
function Pal({ heart = false }: { heart?: boolean }) {
  return (
    <svg
      className={heart ? s.heart : s.star}
      aria-hidden="true"
      viewBox="0 0 318 308"
      stroke={ink}
      strokeWidth="5.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g transform={heart ? 'translate(318 0) scale(-1 1)' : undefined}>
        <g strokeWidth="10">
          <path d="M97 164Q51 208 36 127M221 164Q270 194 282 127" />
          <path d="M149 207q-6 51-51 42M182 206q-5 59 57 48" />
        </g>
        <g transform="translate(-5 -4)">
          <Glove />
        </g>
        <g transform="translate(320 -4) scale(-1 1)">
          <Glove />
        </g>
        <g fill={ink}>
          <path d="M103 255Q85 283 74 258Q60 220 92 221q9 1 6 15l9 2Z" />
          <path d="M231 247q9-28 24-15 17 20-4 40-17 11-26-7Z" />
        </g>
        <g transform={heart ? 'rotate(10 160 140)' : 'rotate(-11 160 140)'}>
          {heart ? (
            <>
              <path
                fill="#ff6968"
                d="M160 239C-12 144 72 -3 160 83 248-3 332 144 160 239Z"
              />
              <path d="M80 111q3-21 23-31" stroke={paper} strokeWidth="9" />
            </>
          ) : (
            <>
              <path
                fill="#ffda41"
                d="M145 42Q160 13 175 42L202 96 257 103Q291 108 267 132L226 173 237 231Q241 261 213 247L160 219 107 247Q79 261 83 231L94 173 53 132Q29 108 63 103L118 96Z"
              />
              <path d="M140 84l13-26" stroke={paper} strokeWidth="8" />
            </>
          )}
          <g
            transform={heart ? 'translate(-3 0)' : 'translate(6 -3)'}
            strokeWidth="4.5"
          >
            <g fill={ink} stroke="none">
              <ellipse cx="148" cy="134" rx="10" ry="21" />
              <ellipse cx="190" cy="134" rx="10" ry="21" />
            </g>
            <g fill={paper} stroke="none">
              <circle cx="151" cy="125" r="3.5" />
              <circle cx="193" cy="125" r="3.5" />
            </g>
            <path d="M139 165q28 12 57-3c-6 36-48 39-57 3Z" fill={ink} />
            <path
              d="M152 183q13-13 30-1-14 13-30 1Z"
              stroke="none"
              fill="#ff9281"
            />
            <g fill={heart ? '#ffad98' : '#ff9072'} stroke="none">
              <ellipse cx="122" cy="162" rx="13" ry="7" />
              <ellipse cx="213" cy="160" rx="13" ry="7" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
export function Pals() {
  return (
    <div className={s.pals}>
      <Pal />
      <Pal heart />
    </div>
  )
}

const stars = [
  [9, 26, 39, 1],
  [18, 19, 16, 0],
  [29, 15, 29, 2],
  [75, 18, 42, 1],
  [88, 27, 18, 0],
  [94, 43, 30, 2],
  [5, 58, 16, 0],
  [27, 67, 33, 1],
  [13, 73, 22, 2],
  [83, 71, 26, 0],
  [70, 59, 19, 0],
  [92, 62, 38, 1],
  [35, 81, 15, 0],
  [65, 85, 24, 2],
  [24, 40, 18, 0],
]
export function Sky({ home }: { home: boolean }) {
  return (
    <div className={home ? s.sky : s.quiet} aria-hidden="true">
      <div className={s.rays} />
      {stars.map(([x, y, size, c], i) => (
        <svg
          key={i}
          style={{
            left: x + '%',
            top: y + '%',
            width: `clamp(9px,${size / 14}vw,${size}px)`,
            animationDelay: -i * 1.3 + 's',
          }}
          className={s.spark}
          viewBox="-22 -22 44 44"
        >
          <path
            d="M0-20Q2-2 17 0 2 2 0 20-2 2-17 0-2-2 0-20Z"
            fill={[paper, '#ffdf46', paper][c]}
            stroke={c ? ink : paper}
            strokeWidth={c ? 3.3 : 2}
            strokeLinejoin="round"
          />
        </svg>
      ))}
      <svg
        className={s.clouds}
        viewBox="0 0 1440 290"
        preserveAspectRatio="none"
        fill={paper}
      >
        <path
          opacity=".46"
          d="M0 22Q108-9 151 103Q269 70 318 181Q451 159 495 248Q647 246 724 286Q860 235 909 250Q980 189 1089 192Q1133 76 1257 111Q1304-7 1440 7V290H0Z"
        />
        <path d="M0 86Q87 75 131 167C203 135 284 165 312 226Q409 210 460 268Q516 256 600 291H845Q889 252 968 261Q1036 196 1124 227Q1188 135 1296 167Q1326 78 1440 65V290H0Z" />
      </svg>
    </div>
  )
}
