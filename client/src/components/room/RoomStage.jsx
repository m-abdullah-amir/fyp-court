import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import SunShadow from '../courtyard/SunShadow.jsx';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { DUR, EASE_BIG } from '../../lib/motion.js';
import styles from './RoomStage.module.css';

let nextLayerId = 0;
const PRUNE_AFTER_MS = 1100; // the takeover (700 ms) or dusk fade (900 ms) has covered the old room

/**
 * Where the arch for a new room starts: the speaker's seat on the bench. The arch is drawn at its
 * final size (wide and tall enough to cover the whole room from that point) and scaled up from
 * the seat's size, so its edges stay sharp (Courtyard spec 5: transform only).
 */
function measureArch(stage, fromKey) {
  if (!stage) return null;
  const s = stage.getBoundingClientRect();
  const seat = fromKey ? document.querySelector(`[data-seat="${fromKey}"] [data-arch]`) : null;
  const r = seat?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 - s.left : s.width / 2;
  const radius = Math.ceil(Math.hypot(Math.max(x, s.width - x), s.height)) + 8;
  const size = radius * 2;
  return { left: x - radius, top: s.height - size, size, from: Math.max((r?.width ?? 56) / size, 0.01) };
}

/**
 * The room above the bench. `room` = { key, color, enter: 'none' | 'arch' | 'fade', from: agentKey }.
 * A new key brings a new room over the old one: an arch rising from the speaker's seat, or a fade
 * (dusk). Backgrounds, the sun's shadow and the content are three separate stacks, so the shadow
 * falls on every room and the text always sits above it.
 */
export default function RoomStage({ room, renderContent, shadow, children }) {
  const stageRef = useRef(null);
  const reduced = useReducedMotion();
  const [layers, setLayers] = useState(() => [{ id: ++nextLayerId, ...room, enter: 'none' }]);

  useLayoutEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1].key === room.key) return prev;
      const enter = reduced && room.enter === 'arch' ? 'fade' : room.enter;
      return [...prev, { id: ++nextLayerId, ...room, enter, geo: enter === 'arch' ? measureArch(stageRef.current, room.from) : null }];
    });
  }, [room, reduced]);

  useEffect(() => {
    if (layers.length < 2) return undefined;
    const timer = setTimeout(() => setLayers((prev) => prev.slice(-1)), PRUNE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [layers.length]);

  const last = layers.length - 1;

  return (
    <div ref={stageRef} className={styles.stage}>
      <div className={styles.backgrounds} aria-hidden="true">
        {layers.map((layer) => (
          <Background key={layer.id} layer={layer} />
        ))}
      </div>

      <SunShadow {...shadow} />

      <div className={styles.contents}>
        {layers.map((layer, i) => (
          <div key={layer.id} className={styles.content} inert={i !== last}>
            {renderContent(layer.key, { leaving: i !== last })}
          </div>
        ))}
      </div>

      {children}
    </div>
  );
}

function Background({ layer }) {
  if (layer.enter === 'arch' && layer.geo) {
    const { left, top, size, from } = layer.geo;
    return (
      <div className={styles.layer}>
        <motion.div
          className={styles.arch}
          style={{ left, top, width: size, height: size, background: layer.color }}
          initial={{ scale: from }}
          animate={{ scale: 1 }}
          transition={{ duration: DUR.big, ease: EASE_BIG }}
        />
      </div>
    );
  }
  if (layer.enter === 'fade') {
    return (
      <motion.div
        className={styles.layer}
        style={{ background: layer.color }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: layer.key === 'dusk' ? DUR.dusk : DUR.big, ease: EASE_BIG }}
      />
    );
  }
  return <div className={styles.layer} style={{ background: layer.color }} />;
}
