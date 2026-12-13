import clsx from 'clsx';
import { AGENTS, TURNS } from '../../lib/agents.js';
import styles from './ProgressLamps.module.css';

/**
 * Seven small doorways in the top bar: the six speeches (two rounds of three) and Titan.
 * A doorway lights in the speaker's colour once their speech is heard; the one speaking now glows.
 * Decorative: the progress text next to it says the same thing in words.
 */
export default function ProgressLamps({ played, seq, scene, className }) {
  const heard = new Set(played);
  const judgeState = scene === 'verdict' ? 'done' : scene === 'dusk' ? 'now' : 'off';

  return (
    <span className={clsx(styles.lamps, className)} aria-hidden="true">
      {TURNS.map((t) => {
        let state = 'off';
        if (heard.has(t.seq)) state = 'done';
        if (scene === 'speech' && seq === t.seq) state = 'now';
        return <Lamp key={t.seq} state={state} color={AGENTS[t.agentKey].nameColor} gapBefore={t.seq === 4} />;
      })}
      <Lamp state={judgeState} color={AGENTS.judge.nameColor} gapBefore judge />
    </span>
  );
}

function Lamp({ state, color, gapBefore, judge = false }) {
  return (
    <span
      className={clsx(styles.lamp, styles[state], gapBefore && styles.gap, judge && styles.judge)}
      style={{ '--c': color }}
    >
      <span className={styles.fill} />
    </span>
  );
}
