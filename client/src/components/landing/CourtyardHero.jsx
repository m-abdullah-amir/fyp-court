import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import clsx from 'clsx';
import Button from '../ui/Button.jsx';
import Fireflies from '../courtyard/Fireflies.jsx';
import ShootingStars from '../courtyard/ShootingStars.jsx';
import HeroDocket from './HeroDocket.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useInView } from '../../hooks/useInView.js';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { AGENTS, DEBATERS, providerLabel } from '../../lib/agents.js';
import { IDEA_RULES } from '../../lib/validators.js';
import { SITE } from '../../lib/site.js';
import { EASE_SMALL, NIGHT } from '../../lib/motion.js';
import styles from './CourtyardHero.module.css';

const DRAFT_KEY = 'fyp.draft'; // the New debate form reads its draft from here
const HEADLINE = SITE.tagline; // "Your FYP idea, on trial."
const LAMP_WORDS = 2; // the last two words ("on trial.") are lit in lamp amber
// Room the docket needs under the form, in px: its height plus a gap above it.
const DOCKET_ROOM = { full: 156 + 24, compact: 104 + 18 };
const DOCKET_BOTTOM = 48; // .copy's padding-bottom, where .docketSlot sits

// Fixed pseudo-random scenery, so the sky is the same on every visit (and in screenshots).
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const rand = seeded(11);
const STARS = Array.from({ length: 54 }, (_, i) => ({
  x: rand() * 100,
  y: rand() * 100,
  size: [1, 1.5, 1.5, 2, 2.6][Math.floor(rand() * 5)],
  twinkle: i % 3 !== 0,
  delay: -rand() * 7,
  dur: 3 + rand() * 4,
  base: 0.3 + rand() * 0.45,
}));
const MOTES = Array.from({ length: 7 }, () => ({
  x: (rand() - 0.5) * 120,
  y: 10 + rand() * 90,
  dx: (rand() - 0.5) * 36,
  size: 1.5 + rand() * 1.8,
  dur: 7 + rand() * 6,
  delay: -rand() * 12,
}));

const CLOUDS = [
  { top: '14%', scale: 1.15, dur: '170s', delay: '-60s' },
  { top: '36%', scale: 0.8, dur: '230s', delay: '-150s' },
  { top: '6%', scale: 0.65, dur: '290s', delay: '-40s' },
];

// The string of lights over the doorways: three scallops (one per doorway, hung from the points
// above the lanterns), five bulbs each, placed on the wire's curve (a parabola, as the SVG draws it).
const SAG = 80; // the lowest point of a scallop, as % of the festoon's height
const SCALLOPS = [0, 1, 2].map((k) =>
  [0.14, 0.32, 0.5, 0.68, 0.86].map((t, j) => ({ x: ((k + t) * 100) / 3, y: 4 * t * (1 - t) * SAG, n: k * 5 + j })),
);

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/**
 * The landing hero: a courtyard at night. Three doorways (Valeria, Fox, Jude) switch on one by one
 * and spill light on the floor; Fox then asks his question once. Hover, focus or tap a doorway and
 * that panelist says a typical line. Sky, wall and doorways shift a little with the mouse.
 */
export default function CourtyardHero() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const authed = status === 'authed';
  const reduced = useReducedMotion();
  const stacked = useMediaQuery('(max-width: 640px)');
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  // The docket fills the space under the title box on desktop (side-by-side layout only).
  const wide = useMediaQuery('(min-width: 961px)');

  const heroRef = useRef(null);
  const copyRef = useRef(null);
  const formRef = useRef(null);
  const frame = useRef(0);
  const [visibleRef, heroVisible] = useInView({ once: false, threshold: 0, rootMargin: '0px' });
  const [courtRef, courtInView] = useInView({ threshold: 0.2, rootMargin: '0px' });

  const [strung, setStrung] = useState(false); // the string of lights is on
  const [lit, setLit] = useState(0); // doorways switched on, 0-3
  const [speaking, setSpeaking] = useState(null); // { key, id }
  const [title, setTitle] = useState(() => readDraft().title ?? '');
  const [risen, setRisen] = useState(false);
  const [docketFit, setDocketFit] = useState(null); // 'full' | 'compact' | null: what fits under the form
  const lights = reduced ? DEBATERS.length : lit;
  // Fireflies, cloud and shooting stars join once the doorways are lit: never part of the first paint.
  const ambient = reduced || lit >= DEBATERS.length;

  // The courtyard switches on once it is on screen; then Fox asks his question (once).
  useEffect(() => {
    if (reduced) {
      setSpeaking((s) => s ?? { key: 'skeptic', id: 0 });
      return undefined;
    }
    if (!courtInView) return undefined;
    const timers = [setTimeout(() => setStrung(true), NIGHT.stringLightsMs)];
    timers.push(...DEBATERS.map((_, i) =>
      setTimeout(() => setLit((n) => Math.max(n, i + 1)), NIGHT.firstLightMs + i * NIGHT.lightGapMs),
    ));
    timers.push(
      setTimeout(
        () => setSpeaking((s) => s ?? { key: 'skeptic', id: 0 }),
        NIGHT.firstLightMs + (DEBATERS.length - 1) * NIGHT.lightGapMs + NIGHT.foxLineAfterMs,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [courtInView, reduced]);

  // Measure the empty space between the form and the bottom of the copy column, and pick the docket
  // that fits in it. The docket is out of the flow, so measuring never depends on it. Re-measures
  // when the window, the fonts or the hint text change any of the blocks above it.
  useEffect(() => {
    const copy = copyRef.current;
    const form = formRef.current;
    if (!wide || !copy || !form) {
      setDocketFit(null);
      return undefined;
    }
    const measure = () => {
      const room = copy.getBoundingClientRect().bottom - DOCKET_BOTTOM - form.getBoundingClientRect().bottom;
      setDocketFit(room >= DOCKET_ROOM.full ? 'full' : room >= DOCKET_ROOM.compact ? 'compact' : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(copy);
    for (const child of copy.children) observer.observe(child);
    return () => observer.disconnect();
  }, [wide]);

  function speak(key, again = false) {
    setSpeaking((s) => (s?.key === key && !again ? s : { key, id: (s?.id ?? 0) + 1 }));
  }

  // Depth: sky, wall and doorways move by different amounts (mouse only, never with reduced motion).
  function onPointerMove(e) {
    if (reduced || !finePointer) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = heroRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', ((clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--py', ((clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }
  function onPointerLeave() {
    cancelAnimationFrame(frame.current);
    heroRef.current?.style.setProperty('--px', '0');
    heroRef.current?.style.setProperty('--py', '0');
  }

  function onSubmit(e) {
    e.preventDefault();
    const clean = title.trim().replace(/\s+/g, ' ');
    if (clean) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...readDraft(), title: clean }));
    navigate(authed ? '/new' : '/signup');
  }

  const words = HEADLINE.split(' ');
  const line = speaking ? AGENTS[speaking.key].sampleLine : '';

  return (
    <section
      ref={(el) => {
        heroRef.current = el;
        visibleRef.current = el;
      }}
      className={styles.hero}
      data-paused={heroVisible ? undefined : ''}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-labelledby="hero-title"
    >
      <div className={styles.sky} aria-hidden="true">
        <div className={styles.skyLayer}>
          <span className={styles.moon} />
          {ambient && (
            <span className={styles.ambientSky}>
              {/* Thin cloud drifting slowly across the sky, veiling the moon as it passes. */}
              {CLOUDS.map((c, i) => (
                <span
                  key={i}
                  className={styles.cloud}
                  style={{ top: c.top, '--scale': c.scale, animationDuration: c.dur, animationDelay: c.delay }}
                />
              ))}
              <ShootingStars />
            </span>
          )}
          {STARS.map((s, i) => (
            <span
              key={i}
              className={clsx(styles.star, s.twinkle && styles.twinkle)}
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                '--s': `${s.size}px`,
                '--o': s.base,
                '--t': `${s.dur}s`,
                '--d': `${s.delay}s`,
              }}
            />
          ))}
        </div>
      </div>

      <div className={clsx('container', styles.layout)}>
        <div ref={copyRef} className={styles.copy}>
          <h1 id="hero-title" className={clsx(styles.headline, (risen || reduced) && styles.risen)}>
            <span className="sr-only">{HEADLINE}</span>
            <span aria-hidden="true">
              {words.map((w, i) => [
                <span key={`${i}-${w}`} className={styles.mask}>
                  <m.span
                    className={clsx(styles.word, i >= words.length - LAMP_WORDS && styles.lampWord)}
                    initial={{ y: '115%' }}
                    animate={{ y: 0 }}
                    transition={{ duration: NIGHT.wordRise, delay: NIGHT.headlineDelay + i * NIGHT.wordStagger, ease: EASE_SMALL }}
                    onAnimationComplete={i === words.length - 1 ? () => setRisen(true) : undefined}
                  >
                    {w}
                  </m.span>
                </span>,
                i < words.length - 1 ? ' ' : null,
              ])}
            </span>
          </h1>

          {/* Readable from the first frame (it is the page's largest text): it only settles into place. */}
          <m.p
            className={styles.sub}
            initial={{ y: 10 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: EASE_SMALL }}
          >
            Valeria argues for your idea, Fox looks for the holes and Jude checks it can be built.
            Then Titan scores it out of 100. Free, live, in about two minutes.
          </m.p>

          <m.form
            ref={formRef}
            className={styles.form}
            onSubmit={onSubmit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1 }}
          >
            <label htmlFor="landing-title" className={styles.label}>What is your project called?</label>
            <div className={styles.field}>
              <input
                id="landing-title"
                className={styles.input}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={IDEA_RULES.title.max}
                placeholder="e.g. Smart campus attendance"
                autoComplete="off"
                enterKeyHint="go"
              />
              <Button type="submit" size="lg" className={styles.go}>Put it to the panel</Button>
            </div>
            <p className={styles.hint}>
              {authed ? (
                <>You go straight to the form. <Link to="/history">See your past debates</Link></>
              ) : (
                <>Free. You make an account first, and your title comes with you. <Link to="/login">Log in</Link></>
              )}
            </p>
          </m.form>

          {docketFit && (risen || reduced) && (
            <div className={styles.docketSlot}>
              <HeroDocket title={title} reduced={reduced} compact={docketFit === 'compact'} />
            </div>
          )}
        </div>

        <div ref={courtRef} className={styles.court}>
          <div className={styles.wallLayer} aria-hidden="true">
            <div className={styles.wall} />
            <div className={styles.floor} />
            <Festoon lit={reduced || strung} />
          </div>

          <div className={styles.doorsLayer}>
            <p id="doors-hint" className="sr-only">Choose a panelist to hear a typical line from them.</p>
            <ul className={styles.doors} aria-label="The panel">
              {DEBATERS.map((key, i) => {
                const agent = AGENTS[key];
                const active = speaking?.key === key;
                return (
                  <li key={key} className={styles.doorItem}>
                    {i > 0 && <Lamp lit={lights > i} />}
                    <button
                      type="button"
                      className={styles.door}
                      data-lit={lights > i || active ? '' : undefined}
                      aria-pressed={active}
                      aria-describedby="doors-hint"
                      style={{ '--room': `var(--room-${key})`, '--name': `var(--name-${key})` }}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && speak(key)}
                      onFocus={() => speak(key)}
                      onClick={() => speak(key, true)}
                    >
                      <span className={styles.arch} aria-hidden="true">
                        <span className={styles.halo} />
                        <span className={styles.spill} />
                        <span className={styles.frame}>
                          <span className={styles.lit} />
                          <span className={styles.bright} />
                        </span>
                        <span className={styles.initial}>{agent.initial}</span>
                      </span>
                      <span className={styles.plate}>
                        <span className={styles.name}>{agent.name}</span>
                        <span className={styles.role}>{agent.title}</span>
                        <span className={styles.provider}>on {providerLabel(agent.provider)}</span>
                        {stacked && active && (
                          <span className={styles.rowLine} aria-hidden="true">
                            <TypedLine key={speaking.id} text={line} reduced={reduced} />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {!stacked && (
              <p className={styles.voice} aria-hidden="true">
                {speaking && (
                  <>
                    <span className={styles.voiceName} style={{ color: `var(--name-${speaking.key})` }}>
                      {AGENTS[speaking.key].name}
                    </span>
                    <TypedLine key={speaking.id} text={line} reduced={reduced} />
                  </>
                )}
              </p>
            )}
            <p className="sr-only" aria-live="polite">
              {speaking ? `${AGENTS[speaking.key].name}: ${line}` : ''}
            </p>
          </div>
          {ambient && !stacked && <Fireflies count={8} seed={23} className={styles.fireflies} />}
        </div>
      </div>
    </section>
  );
}

/** A string of lights along the facade: switches on bulb by bulb, then shimmers softly. */
function Festoon({ lit }) {
  return (
    <span className={styles.festoon} data-lit={lit ? '' : undefined} aria-hidden="true">
      <svg className={styles.wire} viewBox="0 0 300 20" preserveAspectRatio="none" focusable="false">
        <path d="M0 0 Q50 32 100 0 Q150 32 200 0 Q250 32 300 0" />
      </svg>
      {SCALLOPS.map((bulbs, k) => (
        // Each scallop shimmers on its own beat (one loop per scallop, not per bulb).
        <span key={k} className={styles.scallop} style={{ '--shimmer': `${3.6 + k * 1.3}s`, '--after': `${1300 + k * 400}ms` }}>
          {bulbs.map((b) => (
            <i key={b.n} className={styles.bulb} style={{ left: `${b.x}%`, top: `${b.y}%`, '--on': `${b.n * NIGHT.bulbGapMs}ms` }}>
              <b />
            </i>
          ))}
        </span>
      ))}
    </span>
  );
}

/** A wall lantern between two doorways: flickers gently, with dust drifting in its light. */
function Lamp({ lit }) {
  return (
    <span className={styles.lamp} data-lit={lit ? '' : undefined} aria-hidden="true">
      <span className={styles.lampGlow} />
      <span className={styles.lampBracket} />
      <span className={styles.lampHang}>
        <span className={styles.lampBody} />
      </span>
      {MOTES.map((m, i) => (
        <span
          key={i}
          className={styles.mote}
          style={{
            '--x': `${m.x}px`,
            '--y': `${m.y}px`,
            '--dx': `${m.dx}px`,
            '--s': `${m.size}px`,
            '--t': `${m.dur}s`,
            '--d': `${m.delay}s`,
          }}
        />
      ))}
    </span>
  );
}

/** Types a line at a steady pace. The full line is laid out invisibly underneath, so nothing jumps. */
function TypedLine({ text, reduced }) {
  const [count, setCount] = useState(reduced ? text.length : 0);

  useEffect(() => {
    if (reduced) return undefined;
    const timer = setInterval(() => {
      setCount((n) => {
        if (n >= text.length) {
          clearInterval(timer);
          return n;
        }
        return n + 1;
      });
    }, NIGHT.typeMsPerChar);
    return () => clearInterval(timer);
  }, [text, reduced]);

  const quoted = `“${text}”`;
  const shown = count >= text.length ? quoted : `“${text.slice(0, count)}`;
  return (
    <span className={styles.typedWrap}>
      <span className={styles.typedGhost}>{quoted}</span>
      <span className={styles.typed}>
        {shown}
        <span className={clsx(styles.caret, count >= text.length && styles.caretDone)} />
      </span>
    </span>
  );
}
