import { useLayoutEffect, useRef, useState } from 'react';
import { m, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';
import clsx from 'clsx';
import SectionHeading from './SectionHeading.jsx';
import { AGENTS, DEBATERS } from '../../lib/agents.js';
import { fypLabel } from '../../lib/format.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { PATH_SPRING } from '../../lib/motion.js';
import styles from './LitPath.module.css';

const STEPS = [
  {
    title: 'Tell the panel your idea',
    text: 'A few short answers and, if you have one, your proposal PDF. No stack chosen yet? Jude will suggest one. Stuck? Start from an example.',
    scene: 'idea',
  },
  {
    title: 'Watch them argue it out',
    text: 'Valeria argues for it, Fox looks for the holes and Jude checks it can be built. Two live rounds, each panelist on a different AI.',
    scene: 'panel',
  },
  {
    title: 'Hear Titan’s verdict',
    text: 'A score out of 100 across five categories, the strongest points on both sides, and the fixes that would raise it most.',
    scene: 'score',
  },
];

/**
 * "How it works" as a lit path: a line of lamplight draws itself as you scroll, and each step's
 * lantern switches on when the light reaches it. The path is measured from the lanterns, so it
 * follows the layout at every width.
 */
export default function LitPath() {
  const reduced = useReducedMotion();
  const listRef = useRef(null);
  const pathRef = useRef(null);
  const measureRef = useRef(null);
  const [geo, setGeo] = useState({ w: 0, h: 0, d: '', prefixes: [] });
  const [stops, setStops] = useState([]);
  const [lit, setLit] = useState(0);

  // Draw a gentle curve through the lantern centres; redraw whenever the list changes size.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const measure = () => {
      const box = list.getBoundingClientRect();
      const pts = [...list.querySelectorAll('[data-lantern]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
      });
      if (!pts.length) return;
      const all = [{ x: pts[0].x, y: 0 }, ...pts, { x: pts.at(-1).x, y: box.height }];
      let d = `M ${all[0].x} ${all[0].y}`;
      const prefixes = [];
      for (let i = 1; i < all.length; i += 1) {
        const a = all[i - 1];
        const b = all[i];
        const my = (a.y + b.y) / 2;
        d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
        prefixes.push(d);
      }
      setGeo({ w: box.width, h: box.height, d, prefixes });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  // Where along the path each lantern sits (0-1), so it lights exactly when the line arrives.
  useLayoutEffect(() => {
    const path = pathRef.current;
    const probe = measureRef.current;
    if (!path || !probe || !geo.d) return;
    const total = path.getTotalLength() || 1;
    setStops(
      geo.prefixes.slice(0, -1).map((d) => {
        probe.setAttribute('d', d);
        return probe.getTotalLength() / total;
      }),
    );
  }, [geo]);

  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 72%', 'end 58%'] });
  const progress = useSpring(scrollYProgress, PATH_SPRING);
  useMotionValueEvent(progress, 'change', (v) => {
    setLit(stops.filter((s) => v >= s - 0.004).length);
  });
  const litCount = reduced ? STEPS.length : lit;

  return (
    <section id="how" className={styles.section} aria-labelledby="how-title">
      <div className="container">
        <SectionHeading
          id="how-title"
          kicker="How it works"
          title="From idea to verdict in about two minutes"
          text="Describe your project the way you would to a friend. The panel does the rest."
        />

        <div className={styles.walk}>
          <svg className={styles.svg} width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w || 1} ${geo.h || 1}`} aria-hidden="true">
            <path d={geo.d} className={styles.ghostPath} />
            <m.path ref={pathRef} d={geo.d} className={styles.litPath} style={{ pathLength: reduced ? 1 : progress }} />
            <path ref={measureRef} className={styles.probe} />
          </svg>

          <ol ref={listRef} className={styles.steps}>
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                className={clsx(styles.step, i % 2 === 1 && styles.flip)}
                data-lit={litCount > i ? '' : undefined}
              >
                <span className={styles.lantern} data-lantern="" aria-hidden="true">
                  <span className={styles.num}>{i + 1}</span>
                </span>
                <div className={styles.body}>
                  <h3 className={styles.title}>
                    <span className="sr-only">Step {i + 1}: </span>
                    {step.title}
                  </h3>
                  <p className={styles.text}>{step.text}</p>
                  <StepScene kind={step.scene} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** A small picture under each step, drawn in the same courtyard language. */
function StepScene({ kind }) {
  if (kind === 'idea') {
    return (
      <div className={styles.ideaScene} aria-hidden="true">
        <span className={styles.ideaLabel}>What is your project called?</span>
        <span className={styles.ideaField}>
          Smart attendance with face recognition<span className={styles.ideaCaret} />
        </span>
      </div>
    );
  }
  if (kind === 'panel') {
    return (
      <ul className={styles.panelScene} aria-hidden="true">
        {DEBATERS.map((key) => (
          <li key={key} style={{ '--room': `var(--room-${key})`, '--name': `var(--name-${key})` }}>
            <span className={styles.miniArch}>{AGENTS[key].initial}</span>
            <span className={styles.miniName}>{AGENTS[key].name}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={styles.scoreScene} aria-hidden="true">
      <span className={styles.miniScore}>76</span>
      <span className={styles.miniOut}>/100</span>
      <span className={styles.miniStamp}>{fypLabel(76)}</span>
    </div>
  );
}
