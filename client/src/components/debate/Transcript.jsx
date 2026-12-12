import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Pause, Play } from 'lucide-react';
import clsx from 'clsx';
import SpeechBubble from './SpeechBubble.jsx';
import { ROUND_LABELS } from '../../lib/agents.js';
import styles from './Transcript.module.css';

const NEAR_BOTTOM_PX = 64;

/**
 * The live transcript: a role="log" region that auto-scrolls to the newest bubble, stops when the
 * user scrolls up (showing a "Jump to live" pill) and has a "Pause auto-scroll" toggle.
 * `children` is rendered after the last bubble (deliberation card, error panel...).
 */
export default function Transcript({ messages, rounds, live = false, buffers, onRevealStart, onRevealDone, children, className }) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const stickRef = useRef(true);
  const [paused, setPaused] = useState(false);
  const [away, setAway] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const distanceFromBottom = () => {
    const el = scrollRef.current;
    return el ? el.scrollHeight - el.scrollTop - el.clientHeight : 0;
  };

  // Content grows every frame while text types: keep the newest line in view (unless paused / scrolled up).
  useEffect(() => {
    if (!live) return undefined;
    const ro = new ResizeObserver(() => {
      const el = scrollRef.current;
      if (!el) return;
      if (stickRef.current && !pausedRef.current) el.scrollTop = el.scrollHeight;
      else setAway(distanceFromBottom() > NEAR_BOTTOM_PX);
    });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, [live]);

  const onScroll = useCallback(() => {
    const near = distanceFromBottom() <= NEAR_BOTTOM_PX;
    stickRef.current = near;
    setAway(!near);
  }, []);

  const jumpToLive = () => {
    stickRef.current = true;
    setPaused(false);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  };

  const roundList = rounds ?? [...new Set(messages.map((m) => m.round))].map((round) => ({ round, label: ROUND_LABELS[round] }));

  return (
    <div className={clsx(styles.wrap, live && styles.liveWrap, className)}>
      {live && (
        <div className={styles.toolbar}>
          <span className={styles.liveDot} aria-hidden="true" />
          <span className={styles.toolbarTitle}>Live transcript</span>
          <button
            type="button"
            className={styles.pauseBtn}
            aria-pressed={paused}
            onClick={() => {
              setPaused((p) => !p);
              if (paused) jumpToLive();
            }}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            {paused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        className={clsx(styles.scroll, live && styles.scrollLive)}
        onScroll={live ? onScroll : undefined}
        role="log"
        aria-live="polite"
        aria-label="Debate transcript"
        tabIndex={live ? 0 : undefined}
      >
        <div ref={contentRef} className={styles.content}>
          {roundList.map(({ round, label }) => (
            <Fragment key={round}>
              <motion.div
                className={styles.divider}
                initial={live ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
              >
                <span>
                  Round {round}: {label}
                </span>
              </motion.div>
              {messages
                .filter((m) => m.round === round)
                .map((m) => (
                  <SpeechBubble
                    key={m.seq}
                    message={m}
                    live={live}
                    buffers={buffers}
                    onRevealStart={onRevealStart}
                    onRevealDone={onRevealDone}
                  />
                ))}
            </Fragment>
          ))}
          <AnimatePresence>{children}</AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {live && (away || paused) && (
          <motion.button
            type="button"
            className={styles.jump}
            onClick={jumpToLive}
            initial={{ opacity: 0, y: 10, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 10, x: '-50%' }}
            transition={{ duration: 0.2 }}
          >
            <ArrowDown size={14} aria-hidden="true" /> Jump to live
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
