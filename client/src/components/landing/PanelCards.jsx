import { useRef } from 'react';
import { motion } from 'framer-motion';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import ProviderBadge from '../ui/ProviderBadge.jsx';
import SectionHeading from './SectionHeading.jsx';
import { AGENTS, PANEL } from '../../lib/agents.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { fadeUp, stagger } from '../../lib/motion.js';
import shared from './Landing.module.css';
import styles from './PanelCards.module.css';

const MAX_TILT = 6; // degrees

function TiltCard({ agentKey }) {
  const agent = AGENTS[agentKey];
  const ref = useRef(null);
  const frame = useRef(0);
  const reduced = useReducedMotion();

  function onPointerMove(e) {
    if (reduced || e.pointerType !== 'mouse') return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = (clientX - r.left) / r.width - 0.5;
      const dy = (clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--rx', `${(-dy * MAX_TILT * 2).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${(dx * MAX_TILT * 2).toFixed(2)}deg`);
      el.style.setProperty('--mx', `${clientX - r.left}px`);
      el.style.setProperty('--my', `${clientY - r.top}px`);
    });
  }
  function onPointerLeave() {
    cancelAnimationFrame(frame.current);
    ref.current?.style.setProperty('--rx', '0deg');
    ref.current?.style.setProperty('--ry', '0deg');
  }

  return (
    <motion.li variants={fadeUp} className={styles.item}>
      <article
        ref={ref}
        className={styles.card}
        style={{ '--agent': agent.color }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        data-card=""
      >
        <div className={styles.glow} aria-hidden="true" />
        <AgentAvatar agentKey={agentKey} size={76} state="active" />
        <div className={styles.text}>
          <h3 className={styles.name}>{agent.name}</h3>
          <p className={styles.role}>{agent.title}</p>
          <p className={styles.blurb}>{agent.blurb}</p>
        </div>
        <div className={styles.footer}>
          <span className={styles.runs}>Runs on</span>
          <ProviderBadge provider={agent.provider} size="md" />
        </div>
      </article>
    </motion.li>
  );
}

export default function PanelCards() {
  return (
    <section id="panel" className={shared.section} aria-labelledby="panel-title">
      <div className="container">
        <SectionHeading
          id="panel-title"
          eyebrow="Meet the panel"
          title="Four voices, three different AIs"
          text="Each panelist runs on its own free AI provider, so you get genuinely different opinions, not one model talking to itself."
        />
        <motion.ul
          className={styles.grid}
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
        >
          {PANEL.map((key) => <TiltCard key={key} agentKey={key} />)}
        </motion.ul>
      </div>
    </section>
  );
}
