import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import Bench from '../courtyard/Bench.jsx';
import { SeatingView } from './RoomViews.jsx';
import { door, useDoor } from '../../lib/door.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { DUR, EASE_BIG, EASE_SMALL } from '../../lib/motion.js';
import roomStyles from '../../pages/DebateRoom.module.css';
import styles from './DoorOverlay.module.css';

/**
 * The door (Courtyard 5.1): the Start button becomes an arch that grows over the screen in 800 ms.
 * Inside, the room is already set: the title as a nameplate, the three seats rising 80 ms apart and
 * "The panel is taking their seats...". It shrinks back on an error, or fades out once the Debate
 * Room is drawn underneath it.
 */
export default function DoorOverlay() {
  const { phase, rect, title, id } = useDoor();
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  const openedOn = useRef(null);

  // Leaving for another page while the door is open (Back button, an expired session) closes it.
  useEffect(() => {
    if (phase === 'idle') {
      openedOn.current = null;
      return;
    }
    if (openedOn.current === null) openedOn.current = pathname;
    else if (pathname !== openedOn.current && pathname !== '/debate') door.abandon();
  }, [phase, pathname]);

  return (
    <AnimatePresence onExitComplete={() => door.done()}>
      {(phase === 'opening' || phase === 'closing') && (
        <Door key={id} phase={phase} rect={rect} title={title} reduced={reduced} />
      )}
    </AnimatePresence>
  );
}

function Door({ phase, rect, title, reduced }) {
  const geo = useMemo(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cx = rect ? rect.x + rect.w / 2 : vw / 2;
    const radius = Math.ceil(Math.hypot(Math.max(cx, vw - cx), vh)) + 8;
    const size = radius * 2;
    const bottom = rect ? rect.y + rect.h : vh;
    return {
      left: cx - radius,
      top: vh - size,
      size,
      from: { y: bottom - vh, scale: Math.max((rect?.w ?? 200) / size, 0.02) },
    };
  }, [rect]);

  const closing = phase === 'closing';

  const shut = reduced ? { opacity: 0 } : { ...geo.from, opacity: 0 };
  const archAnimate = closing ? shut : { y: 0, scale: 1, opacity: 1 };

  return (
    <m.div
      className={styles.overlay}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      // Leaving over the room: a slow fade. After shrinking back: gone at once.
      exit={{ opacity: 0, transition: { duration: closing ? 0 : 0.45, ease: EASE_SMALL } }}
      aria-hidden="true"
    >
      <m.div
        className={styles.arch}
        style={{ left: geo.left, top: geo.top, width: geo.size, height: geo.size }}
        initial={reduced ? { opacity: 0 } : { ...geo.from, opacity: 0.6 }}
        animate={archAnimate}
        onAnimationComplete={() => closing && door.done()}
        transition={
          closing
            ? { duration: reduced ? 0.2 : DUR.door * 0.85, ease: EASE_BIG }
            : { duration: reduced ? 0.25 : DUR.door, ease: EASE_BIG, opacity: { duration: 0.15 } }
        }
      />
      <m.div
        className={styles.frame}
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: closing ? 0.15 : 0.3, delay: closing || reduced ? 0 : 0.4 }}
      >
        <div className={styles.stage}>
          <span className={styles.lamp} />
          <SeatingView title={title} />
        </div>
        <Bench rise={!reduced} riseDelay={0.45}>
          {/* Holds the place of the room's Transcript button, so the seats line up at the hand-off. */}
          <span className={roomStyles.transcriptBtn} style={{ visibility: 'hidden' }}>
            Transcript <span className={roomStyles.count}>0</span>
          </span>
        </Bench>
      </m.div>
    </m.div>
  );
}
