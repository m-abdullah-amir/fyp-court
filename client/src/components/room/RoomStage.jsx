import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { m } from 'framer-motion';
import SunShadow from '../courtyard/SunShadow.jsx';
import Motes from '../courtyard/Motes.jsx';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { BURST, DUR, EASE_BIG, EASE_SMALL } from '../../lib/motion.js';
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
  return { left: x - radius, top: s.height - size, size, from: Math.max((r?.width ?? 56) / size, 0.01), ox: x, oy: s.height };
}

/**
 * The room above the bench. `room` = { key, color, enter: 'none' | 'arch' | 'fade', from: agentKey, burst }.
 * A new key brings a new room over the old one: an arch rising from the speaker's seat with a burst
 * of their colour, or a fade (dusk). Backgrounds, the lamplight, the lattice shadow and the content
 * are separate stacks, so the light falls on every room and the text always sits above it.
 * At dusk the lamplight goes out.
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

      <div className={clsx(styles.lamplight, room.key === 'dusk' && styles.lampsOut)} aria-hidden="true">
        {!reduced && <Motes />}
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
    const { left, top, size, from, ox, oy } = layer.geo;
    return (
      <div className={styles.layer}>
        <m.div
          className={styles.arch}
          style={{ left, top, width: size, height: size, background: layer.color }}
          initial={{ scale: from }}
          animate={{ scale: 1 }}
          transition={{ duration: DUR.big, ease: EASE_BIG }}
        />
        {layer.burst && <Burst x={ox} y={oy} color={layer.burst} />}
      </div>
    );
  }
  if (layer.enter === 'fade') {
    return (
      <m.div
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

function makeSparks() {
  return Array.from({ length: BURST.sparks }, (_, i) => {
    // Fan out upwards from the seat, from about 20deg to 160deg.
    const angle = Math.PI * (1.1 + (0.8 * i) / (BURST.sparks - 1)) + (Math.random() - 0.5) * 0.2;
    const distance = BURST.distance[0] + Math.random() * (BURST.distance[1] - BURST.distance[0]);
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      size: 3 + Math.round(Math.random() * 3),
      delay: Math.random() * 0.12,
    };
  });
}

/** A flare of the speaker's colour at their seat, with sparks thrown up into the new room. */
function Burst({ x, y, color }) {
  const [sparks] = useState(makeSparks);
  return (
    <div className={styles.burst} style={{ left: x, top: y, '--burst': color }} aria-hidden="true">
      <m.span
        className={styles.flare}
        initial={{ scale: 0.15, opacity: 0.95 }}
        animate={{ scale: 3.4, opacity: 0 }}
        transition={{ duration: BURST.duration, ease: EASE_SMALL }}
      />
      {sparks.map((p, i) => (
        <m.i
          key={i}
          className={styles.spark}
          style={{ width: p.size, height: p.size }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0 }}
          transition={{ duration: 0.8, delay: 0.05 + p.delay, ease: EASE_SMALL }}
        />
      ))}
    </div>
  );
}
