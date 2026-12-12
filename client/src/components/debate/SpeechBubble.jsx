import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import AgentAvatar from './AgentAvatar.jsx';
import FallbackChip from './FallbackChip.jsx';
import { Equalizer, ThinkingDots } from './Indicators.jsx';
import ProviderBadge from '../ui/ProviderBadge.jsx';
import { AGENTS, providerLabel } from '../../lib/agents.js';
import { useTypewriter } from '../../hooks/useTypewriter.js';
import { spring } from '../../lib/motion.js';
import styles from './SpeechBubble.module.css';

/**
 * One agent message. Live bubbles type their text from the stream buffer (only this component
 * re-renders per frame); saved messages (History) render their text directly.
 *
 * Screen readers: the transcript is a role="log" region. While text is typing it is aria-hidden,
 * and the finished text is added in one piece, so each message is announced once, not per token.
 */
function SpeechBubble({ message, live = false, buffers, onRevealStart, onRevealDone }) {
  const { seq, agentKey, phase, provider, model } = message;
  const agent = AGENTS[agentKey];
  const typing = live && (phase === 'thinking' || phase === 'speaking');

  const typed = useTypewriter(buffers, seq, {
    active: typing,
    startAt: message.startAt,
    onStart: () => onRevealStart?.(seq),
    onDone: (text) => onRevealDone?.(seq, text),
  });

  const finished = !live || phase === 'done' || phase === 'cut';
  const text = finished ? (live && phase === 'cut' ? message.content || typed : message.content) : typed;
  const thinking = typing && !typed;

  return (
    <motion.article
      className={clsx(styles.bubble, typing && styles.live)}
      style={{ '--agent': agent.color }}
      initial={live ? { opacity: 0, y: 16, scale: 0.98 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring}
      data-seq={seq}
    >
      <header className={styles.head} aria-hidden="true">
        <AgentAvatar agentKey={agentKey} size={30} state={typing ? (thinking ? 'thinking' : 'active') : 'active'} />
        <div className={styles.who}>
          <span className={styles.name}>{agent.name}</span>
          <span className={styles.role}>{agent.title}</span>
        </div>
        {phase === 'speaking' && <Equalizer color={agent.color} />}
        {live && <FallbackChip fallback={message.fallback} />}
        <span className={styles.spacer} />
        <AnimatePresence>
          {finished && provider && (
            <motion.span
              initial={live ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <ProviderBadge provider={provider} model={model} />
            </motion.span>
          )}
        </AnimatePresence>
      </header>

      <div className={styles.body}>
        {thinking ? (
          <span aria-hidden="true">
            <ThinkingDots color={agent.color} label={agent.thinking} />
          </span>
        ) : finished ? (
          <p className={styles.text}>
            <span className="sr-only">
              {agent.name}, {agent.title}
              {provider ? `, via ${providerLabel(provider)}` : ''}:{' '}
            </span>
            {text}
          </p>
        ) : (
          <p className={styles.text} aria-hidden="true">
            {text}
            <span className={styles.caret} />
          </p>
        )}
        {phase === 'cut' && <p className={styles.cut}>Cut off before finishing.</p>}
      </div>
    </motion.article>
  );
}

export default memo(SpeechBubble);
