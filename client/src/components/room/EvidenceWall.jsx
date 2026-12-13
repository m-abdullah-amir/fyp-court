import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { m, useAnimationControls } from 'framer-motion';
import clsx from 'clsx';
import { AGENTS } from '../../lib/agents.js';
import { STATUS_LABELS } from '../../lib/evidence.js';
import { EASE_SMALL, EVIDENCE } from '../../lib/motion.js';
import styles from './EvidenceWall.module.css';

// Each slip hangs a little crooked, in its own direction; trouble tips it further.
const BASE_TILT = { A: -1.6, B: 1.4, C: -0.9 };
const EXTRA_TILT = { standing: 0, contested: 3, shaken: 7.5 };
const MAX_MARKS = 2; // the latest two concessions or challenges are written on a slip

/**
 * The evidence wall (desktop): each panelist's main point, pinned as a paper slip in their colour.
 * Rebuttals mark them: a challenge knocks the slip and scores a line across it, a concession makes
 * it glow. A slip that was challenged and never conceded slips down on its pin ("Shaken").
 * `exhibits` come from useEvidence; one that has not landed yet keeps its place, unseen.
 */
export default function EvidenceWall({ exhibits, dim = false }) {
  const anyLanded = exhibits.some((e) => e.landed);
  const wallRef = useRef(null);
  const bodyRef = useRef(null);
  const fit = useFitHeight(wallRef, bodyRef);
  return (
    <section ref={wallRef} className={clsx(styles.wall, dim && styles.dim)} aria-labelledby="wall-title">
      <div ref={bodyRef} className={styles.body} style={fit < 1 ? { transform: `scale(${fit})` } : undefined}>
        <h2 id="wall-title" className={styles.heading}>
          Evidence wall <span className={styles.forTitan}>for Titan</span>
        </h2>
        {!anyLanded && !exhibits.length && <p className={styles.empty}>Each panelist&apos;s main point is pinned here.</p>}
        {exhibits.length > 0 && (
          <ol className={styles.slips}>
            {exhibits.map((e) => (
              <Slip key={e.letter} exhibit={e} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const SLIP_ROOM_PX = 12; // a shaken slip hangs a little lower than its place
const MIN_FIT = 0.72;

/**
 * Short screens: three slips with their marks can be taller than the column. Rather than run into
 * the speech controls, the wall scales down (from its top right corner) until it fits.
 */
function useFitHeight(outerRef, innerRef) {
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return undefined;
    const measure = () => {
      const room = outer.clientHeight - SLIP_ROOM_PX;
      const need = inner.offsetHeight; // the layout height: the scale does not change it
      const next = need > room && room > 0 ? Math.max(MIN_FIT, room / need) : 1;
      setFit((prev) => (Math.abs(prev - next) > 0.005 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [outerRef, innerRef]);
  return fit;
}

function Slip({ exhibit }) {
  const { letter, agentKey, text, status, landed, marks } = exhibit;
  const agent = AGENTS[agentKey];
  const base = BASE_TILT[letter] ?? 0;
  const tilt = base + EXTRA_TILT[status] * Math.sign(base || 1);
  const knock = useAnimationControls();
  const last = marks[marks.length - 1];

  // A new mark knocks the slip on its pin: hard for a challenge, a small lift for a concession.
  useEffect(() => {
    if (!last) return;
    if (last.type === 'challenge') {
      knock.start({ rotate: [0, 9, -6, 3, 0], transition: { duration: 1, ease: 'easeOut' } });
    } else {
      knock.start({ y: [0, -5, 0], transition: { duration: 0.6, ease: EASE_SMALL } });
    }
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const challenges = marks.filter((mk) => mk.type === 'challenge');
  const concessions = marks.filter((mk) => mk.type === 'concede').length;

  return (
    <li className={styles.slot} data-exhibit={letter} style={{ '--pin': agent.nameColor }}>
      <m.span
        className={styles.pin}
        data-pin=""
        aria-hidden="true"
        initial={false}
        animate={{ scale: landed ? 1 : 0 }}
        transition={{ duration: 0.25, ease: EASE_SMALL }}
      />
      {/* The pose (how it hangs, from its status) and the knock (one-off) are separate layers. */}
      <m.div
        className={styles.pose}
        initial={{ opacity: 0, y: -22, rotate: tilt - 12 }}
        animate={landed ? { opacity: status === 'shaken' ? 0.72 : 1, y: status === 'shaken' ? 7 : 0, rotate: tilt } : { opacity: 0, y: -22, rotate: tilt - 12 }}
        transition={{ rotate: EVIDENCE.swing, y: EVIDENCE.swing, opacity: { duration: 0.25 } }}
        aria-hidden={landed ? undefined : 'true'}
      >
        <m.div className={clsx(styles.slip, styles[`st_${status}`])} animate={knock}>
          <p className={styles.top}>
            <span>
              Exhibit {letter} <span className={styles.owner}>· {agent.name}</span>
            </span>
            <span className={styles.status}>{STATUS_LABELS[status]}</span>
          </p>
          <p className={styles.point}>{text}</p>
          {marks.length > 0 && (
            <ul className={styles.marks}>
              {marks.slice(-MAX_MARKS).map((mk) => (
                <li key={mk.id} style={{ '--by': AGENTS[mk.by].nameColor }}>
                  {mk.type === 'challenge' ? 'Challenged' : 'Conceded'} by {AGENTS[mk.by].name}
                </li>
              ))}
            </ul>
          )}
          {/* A score line across the slip for each challenge, in the challenger's colour. */}
          {challenges.map((mk, i) => (
            <m.span
              key={mk.id}
              className={styles.strike}
              style={{ '--by': AGENTS[mk.by].nameHex, top: `${44 + i * 16}%` }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.35, ease: EASE_SMALL }}
              aria-hidden="true"
            />
          ))}
          {concessions > 0 && (
            <m.span
              key={`glow-${concessions}`}
              className={styles.glow}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              aria-hidden="true"
            />
          )}
        </m.div>
      </m.div>
    </li>
  );
}

// ---- Threads ----------------------------------------------------------------------------------

/** Where a thread starts: just after the speaker's name in the room, or their seat on the bench. */
function fromPoint(agentKey, origin) {
  const names = document.querySelectorAll(`[data-speaker-name="${agentKey}"]`);
  const name = names[names.length - 1];
  if (name) {
    // The heading spans the whole column: measure the name itself.
    const range = document.createRange();
    range.selectNodeContents(name);
    const r = range.getBoundingClientRect();
    if (r.width) return { x: r.right + 14 - origin.left, y: r.top + r.height * 0.68 - origin.top };
  }
  const seat = document.querySelector(`[data-seat="${agentKey}"] [data-arch]`)?.getBoundingClientRect();
  return seat ? { x: seat.left + seat.width / 2 - origin.left, y: seat.top - origin.top } : null;
}

/**
 * Where a thread ends: the left edge of the exhibit's slip, halfway down (the side facing the room).
 * Measured on the slot, which does not move, so a slip still swinging in is aimed at where it will hang.
 */
function toPoint(letter, origin) {
  const slot = document.querySelector(`[data-exhibit="${letter}"]`)?.getBoundingClientRect();
  return slot ? { x: slot.left - origin.left, y: slot.top + 3 + slot.height / 2 - origin.top } : null;
}

/**
 * A thread from the speaker's name to a slip, drawn like a route on a map: level along the (empty)
 * line of the name, down the gap between the speech and the wall, then in to the slip's side.
 * It never crosses the speech or another slip.
 */
function threadPath(a, b) {
  const gx = b.x - 22; // the middle of the 44px gap left of the wall
  if (gx <= a.x + 24) return `M ${a.x} ${a.y} L ${b.x} ${b.y}`; // no room for a route: go straight
  const drop = b.y - a.y;
  const r = Math.min(18, Math.abs(drop) / 2, 22);
  const dir = Math.sign(drop) || 1;
  return [
    `M ${a.x} ${a.y}`,
    `H ${gx - r}`,
    `Q ${gx} ${a.y}, ${gx} ${a.y + r * dir}`,
    `V ${b.y - r * dir}`,
    `Q ${gx} ${b.y}, ${gx + r} ${b.y}`,
    `H ${b.x}`,
  ].join(' ');
}

/**
 * Threads of the speaker's light, drawn from their name to the exhibit they pin, concede or
 * challenge. `flights` come from useEvidence; each is measured once, when it starts.
 */
export function ThreadLayer({ flights }) {
  const svgRef = useRef(null);
  const [paths, setPaths] = useState({});

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const origin = svg.getBoundingClientRect();
    setPaths((prev) => {
      const next = {};
      let changed = false;
      for (const f of flights) {
        if (prev[f.key]) {
          next[f.key] = prev[f.key];
          continue;
        }
        const a = fromPoint(f.by, origin);
        const b = toPoint(f.target, origin);
        if (!a || !b) continue;
        next[f.key] = { d: threadPath(a, b), end: b, color: AGENTS[f.by].nameHex, kind: f.kind };
        changed = true;
      }
      if (!changed && Object.keys(next).length === Object.keys(prev).length) return prev;
      return next;
    });
  }, [flights]);

  return (
    <svg ref={svgRef} className={styles.threads} aria-hidden="true">
      {flights.map((f) => {
        const p = paths[f.key];
        if (!p) return null;
        return (
          <g key={f.key} className={styles[`thread_${p.kind}`]} style={{ '--c': p.color }}>
            <m.path
              d={p.d}
              className={styles.thread}
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: 1, opacity: [1, 1, 0] }}
              transition={{
                pathLength: { duration: EVIDENCE.thread, ease: EASE_SMALL },
                opacity: { duration: EVIDENCE.flightMs / 1000, times: [0, 0.6, 1] },
              }}
            />
            {/* Where it lands, a spark of the speaker's colour. */}
            <m.circle
              cx={p.end.x}
              cy={p.end.y}
              r={6}
              className={styles.spark}
              style={{ transformOrigin: `${p.end.x}px ${p.end.y}px` }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.6, 2.8], opacity: [0, 1, 0] }}
              transition={{ delay: EVIDENCE.thread - 0.05, duration: 0.7, ease: 'easeOut' }}
            />
          </g>
        );
      })}
    </svg>
  );
}
