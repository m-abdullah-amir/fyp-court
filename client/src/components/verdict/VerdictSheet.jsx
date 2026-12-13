import { useEffect, useRef, useState } from 'react';
import { animate, m, useAnimationControls } from 'framer-motion';
import { Check } from 'lucide-react';
import clsx from 'clsx';
import { AGENTS, providerLabel } from '../../lib/agents.js';
import { scoreBand, scoreHex } from '../../lib/format.js';
import { CATEGORIES, IMPACT_LABELS, deltaLine } from '../../lib/verdict.js';
import { RULING_LABELS } from '../../lib/evidence.js';
import { DISCLAIMER, SITE } from '../../lib/site.js';
import Logo from '../ui/Logo.jsx';
import { sound } from '../../lib/sound.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { SPARKS, VERDICT } from '../../lib/motion.js';
import styles from './VerdictSheet.module.css';

// Fixed spark directions, so the burst looks the same every time.
const SPARK_LIST = Array.from({ length: SPARKS.count }, (_, i) => {
  const angle = (i / SPARKS.count) * Math.PI * 2 + (i % 2) * 0.22;
  const dist = SPARKS.distance[0] + ((i * 37) % (SPARKS.distance[1] - SPARKS.distance[0]));
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.7, size: 3 + (i % 3) };
});

const COUNT_EASE = [0.16, 1, 0.3, 1];
const STAMP_EASE = [0.55, 0, 1, 0.45]; // falls fast and lands hard

/**
 * Titan's verdict on one sheet (Courtyard 6.5), in reading order: title; score, stamp and the change
 * since the last run; summary; where the panel landed; the marking sheet; his rulings on the evidence
 * wall (each panelist's main point: upheld, partly upheld or overruled); advantages and
 * disadvantages; why consider it and why not; how to improve (a checklist); actions; disclaimer.
 *
 * `live` plays the verdict at dusk (5.3): the score counts up over 1.6 s in fixed digit slots,
 * holds 200 ms, the stamp lands and the sheet shakes 4 px, then the marking rows fill 120 ms apart
 * (80 and above also gets confetti). From History, or with reduced motion, it is shown at once.
 */
export default function VerdictSheet({
  title,
  verdict,
  parent,
  landed = [],
  live = false,
  startDelay = 0,
  checked,
  onToggleImprovement,
  onStamped,
  actions,
  children,
}) {
  const reduced = useReducedMotion();
  const play = live && !reduced;
  const [shown, setShown] = useState(play ? 0 : verdict.totalScore);
  const [stamped, setStamped] = useState(!play);
  const sheet = useAnimationControls();
  const onStampedRef = useRef(onStamped);
  onStampedRef.current = onStamped;
  const score = verdict.totalScore;
  const band = scoreBand(score);

  useEffect(() => {
    if (!play) {
      onStampedRef.current?.();
      return undefined;
    }
    let counter;
    let lastTick = 0;
    const timers = [];
    timers.push(
      setTimeout(() => {
        counter = animate(0, score, {
          duration: VERDICT.scoreCountMs / 1000,
          ease: COUNT_EASE,
          onUpdate: (v) => {
            const n = Math.round(v);
            setShown(n);
            if (n - lastTick >= 4) {
              lastTick = n;
              sound.tick();
            }
          },
          onComplete: () => {
            timers.push(
              setTimeout(() => {
                setStamped(true);
                timers.push(
                  setTimeout(() => {
                    sound.thud();
                    sheet.start({
                      x: [0, -VERDICT.shakePx, VERDICT.shakePx, -VERDICT.shakePx / 2, VERDICT.shakePx / 2, 0],
                      transition: { duration: 0.32 },
                    });
                    if (score >= 80) celebrate(score);
                    onStampedRef.current?.();
                  }, VERDICT.stamp * 1000),
                );
              }, VERDICT.holdBeforeStampMs),
            );
          },
        });
      }, startDelay * 1000),
    );
    return () => {
      counter?.stop();
      timers.forEach(clearTimeout);
    };
    // The verdict plays once per sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const digits = String(shown).padStart(2, ' ').split('');
  const delta = parent ? deltaLine(parent.totalScore, score) : null;
  const scores = verdict.categoryScores ?? {};
  const rowDelay = (i) => (play ? VERDICT.stamp + 0.3 + (i * VERDICT.rowStaggerMs) / 1000 : 0);

  return (
    <m.article className={styles.sheet} animate={sheet} aria-labelledby="verdict-title">
      {/* After the stamp, the lamps over the sheet warm up in the colour of the result. */}
      {play && (
        <m.span
          className={clsx(styles.relight, styles[`band_${band}`])}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: stamped ? 1 : 0 }}
          transition={{ duration: VERDICT.relight, delay: stamped ? VERDICT.stamp : 0, ease: COUNT_EASE }}
        />
      )}
      {/* Printed ("Download PDF") only: on screen the site header carries the name. */}
      <div className={`print-only ${styles.printBrand}`}>
        <Logo />
        <span className={styles.printTagline}>{SITE.tagline}</span>
      </div>
      <header className={styles.head}>
        <span className={styles.titanArch} aria-hidden="true">T</span>
        <div>
          <p className={styles.by}>Titan&apos;s verdict</p>
          {verdict.provider && (
            <p className={styles.meta}>
              Judged on {verdict.provider === 'mock' ? 'Mock (practice mode)' : providerLabel(verdict.provider)}
            </p>
          )}
        </div>
      </header>

      <h1 id="verdict-title" className={styles.title}>{title}</h1>

      <div className={styles.columns}>
        <div className={styles.left}>
          <div className={styles.scoreRow}>
            <p className={styles.score}>
              <span className="sr-only">
                {score} out of 100, {verdict.fypLabel}
              </span>
              <span className={styles.digits} aria-hidden="true">
                {digits.map((d, i) => (
                  // Fixed-width slots: the number never jitters while it counts.
                  <span key={i} className={styles.slot}>{d}</span>
                ))}
              </span>
              <span className={styles.outOf} aria-hidden="true">/100</span>
            </p>
            <div className={styles.stampWrap}>
              <m.p
                className={clsx(styles.stamp, styles[`band_${band}`])}
                aria-hidden="true"
                initial={false}
                animate={stamped ? { opacity: 1, scale: 1, rotate: -4 } : { opacity: 0, scale: 1.6, rotate: -8 }}
                transition={{ duration: play ? VERDICT.stamp : 0, ease: STAMP_EASE }}
              >
                {verdict.fypLabel}
              </m.p>
              {play && stamped && (
                // The stamp's impact: a ring of its colour pushed out from where it lands.
                <m.span
                  className={clsx(styles.stampRing, styles[`band_${band}`])}
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 1, rotate: -4 }}
                  animate={{ opacity: [0, 0.9, 0], scale: [1, 1, 1.35] }}
                  transition={{ duration: VERDICT.impact, delay: VERDICT.stamp, times: [0, 0.05, 1], ease: COUNT_EASE }}
                />
              )}
              {play && stamped && (
                <span className={styles.sparks} aria-hidden="true">
                  {SPARK_LIST.map((s, i) => (
                    <m.span
                      key={i}
                      className={styles.spark}
                      style={{ width: s.size, height: s.size }}
                      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                      animate={{ x: s.x, y: s.y, opacity: 0, scale: 0.4 }}
                      transition={{ duration: SPARKS.duration, delay: VERDICT.stamp, ease: COUNT_EASE }}
                    />
                  ))}
                </span>
              )}
            </div>
          </div>
          {delta && (
            <p className={clsx(styles.delta, parent.totalScore > score && styles.deltaDown)}>{delta}</p>
          )}
          <p className={styles.summary}>{verdict.summary}</p>

          {landed.length > 0 && (
            <section aria-labelledby="landed-title">
              <h2 id="landed-title" className={styles.subhead}>Where the panel landed</h2>
              <ul className={styles.landed}>
                {landed.map((l) => (
                  <li key={l.key} style={{ '--name': AGENTS[l.key].nameColor }}>
                    <span className={styles.landedName}>{AGENTS[l.key].name}</span>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className={styles.right} aria-labelledby="marks-title">
          <h2 id="marks-title" className={styles.subhead}>Marking sheet</h2>
          <ol className={styles.rows}>
            {CATEGORIES.filter((c) => scores[c.key]).map((c, i) => {
              const row = scores[c.key];
              return (
                <li key={c.key} className={styles.row}>
                  <div className={styles.rowTop}>
                    <span>{c.label}</span>
                    <span className={styles.rowScore}>
                      {row.score}/{row.max}
                    </span>
                  </div>
                  <span className={styles.track} aria-hidden="true">
                    {/* The fill slides in from the left (not stretched), so the ember at its
                        leading edge keeps its shape while the bar runs. */}
                    <m.span
                      className={styles.fill}
                      initial={{ x: play ? '-100%' : `${(row.score / row.max - 1) * 100}%` }}
                      animate={{ x: stamped ? `${(row.score / row.max - 1) * 100}%` : '-100%' }}
                      transition={{ duration: play ? VERDICT.barFill : 0, delay: rowDelay(i), ease: [0.22, 1, 0.36, 1] }}
                    >
                      {play && (
                        <m.span
                          className={styles.ember}
                          initial={{ opacity: 0 }}
                          animate={stamped ? { opacity: [0, 1, 1, 0] } : { opacity: 0 }}
                          transition={{ duration: VERDICT.barFill + 0.5, delay: rowDelay(i), times: [0, 0.1, 0.6, 1] }}
                        />
                      )}
                    </m.span>
                  </span>
                  {row.reason && <p className={styles.reason}>{row.reason}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {verdict.rulings?.length > 0 && (
        <section className={styles.rulingsSection} aria-labelledby="rulings-title">
          <h2 id="rulings-title" className={styles.subhead}>Titan&apos;s rulings on the evidence</h2>
          <ol className={styles.rulings}>
            {verdict.rulings.map((r, i) => {
              const agent = AGENTS[r.agentKey];
              const label = RULING_LABELS[r.ruling] ?? RULING_LABELS.partly;
              return (
                <li key={r.letter} className={styles.ruling} style={{ '--name': agent?.nameColor }}>
                  <div>
                    <p className={styles.rulingWho}>
                      Exhibit {r.letter}
                      {agent && ` · ${agent.name}`}
                    </p>
                    <p className={styles.rulingPoint}>{r.text}</p>
                    {r.reason && <p className={styles.rulingReason}>{capitalise(r.reason)}</p>}
                  </div>
                  {/* Each ruling is stamped after the score's stamp, one by one. */}
                  <m.p
                    className={clsx(styles.rulingStamp, styles[`ruling_${r.ruling}`])}
                    initial={false}
                    animate={stamped ? { opacity: 1, scale: 1, rotate: -3 } : { opacity: 0, scale: 1.5, rotate: -8 }}
                    transition={{ duration: play ? VERDICT.stamp : 0, delay: play ? rowDelay(CATEGORIES.length) + i * 0.28 : 0, ease: STAMP_EASE }}
                  >
                    <span className="sr-only">Titan&apos;s ruling: </span>
                    {label}
                  </m.p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className={styles.pairs}>
        <Points title="Advantages" items={verdict.advantages} tone="good" />
        <Points title="Disadvantages" items={verdict.disadvantages} tone="bad" />
        <Points title="Why consider it" items={verdict.whyConsider} tone="consider" />
        <Points title="Why not" items={verdict.whyNotConsider} tone="not" />
      </div>

      {verdict.improvements?.length > 0 && (
        <section className={styles.improveSection} aria-labelledby="improve-title">
          <h2 id="improve-title" className={styles.subhead}>How to improve</h2>
          <p className={styles.improveHint}>
            Sorted by impact.{onToggleImprovement ? ' Tick the ones you will do: they go into your idea when you re-run it.' : ''}
          </p>
          <ul className={styles.improve}>
            {verdict.improvements.map((imp) => {
              const on = checked?.has(imp.title) ?? false;
              const body = (
                <>
                  <span className={styles.impTitle}>{imp.title}</span>
                  <span className={styles.impact}>{IMPACT_LABELS[imp.impact] ?? IMPACT_LABELS.medium}</span>
                  {imp.detail && <span className={styles.impDetail}>{imp.detail}</span>}
                </>
              );
              return (
                <li key={imp.title} className={clsx(styles.improveItem, on && styles.improveOn)}>
                  {onToggleImprovement ? (
                    <label className={styles.improveLabel}>
                      <input
                        type="checkbox"
                        className={styles.checkInput}
                        checked={on}
                        onChange={() => onToggleImprovement(imp.title)}
                      />
                      <span className={styles.box} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span>
                      <span className={styles.impBody}>{body}</span>
                    </label>
                  ) : (
                    <div className={styles.improveLabel}>
                      <span className={styles.box} aria-hidden="true" />
                      <span className={styles.impBody}>{body}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {actions}

      <p className={styles.disclaimer}>{DISCLAIMER}</p>

      {children}
    </m.article>
  );
}

function Points({ title, items = [], tone }) {
  if (!items?.length) return null;
  return (
    <section className={clsx(styles.points, styles[`tone_${tone}`])} aria-label={title}>
      <h2 className={styles.subhead}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item}>{capitalise(item)}</li>
        ))}
      </ul>
    </section>
  );
}

/** 80 and above: a burst of confetti in the courtyard's colours (loaded on demand). */
function celebrate(score) {
  import('canvas-confetti')
    .then(({ default: confetti }) => {
      confetti({
        particleCount: 90,
        spread: 75,
        startVelocity: 40,
        origin: { x: 0.3, y: 0.35 },
        colors: [scoreHex(score), '#FFB347', '#F0C75E', '#FF8A5C', '#7DB8FF', '#F1E9DC'],
        disableForReducedMotion: true,
      });
    })
    .catch(() => {});
}

/** Model text sometimes starts a point in lower case; the sheet shows each one as a sentence. */
function capitalise(text) {
  return typeof text === 'string' && text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}
