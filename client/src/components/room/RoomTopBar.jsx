import clsx from 'clsx';
import { AudioLines, AudioLinesOff, Maximize, Minimize, Volume2, VolumeX } from 'lucide-react';
import Button from '../ui/Button.jsx';
import ProgressLamps from './ProgressLamps.jsx';
import { ROUND_LABELS, TURN_COUNT, turnFor } from '../../lib/agents.js';
import styles from './RoomTopBar.module.css';

const SCENE_LABELS = {
  seating: 'Taking their seats',
  rebuttals: 'Rebuttals',
  dusk: "Titan's verdict",
  verdict: "Titan's verdict",
  error: 'Debate stopped',
  idle: '',
};

/**
 * The debate room's top bar: the idea's nameplate, where the debate is (in lamps and in words),
 * voices, sound and full screen, and Skip or Cancel. It is hidden once the verdict sheet is up.
 * `onSkip` / `onCancel` are passed only while that action is possible.
 */
export default function RoomTopBar({ title, view, voiceToggle, soundToggle, fullscreen, onSkip, onCancel }) {
  const turn = view.seq ? turnFor(view.seq) : null;
  const progress =
    view.scene === 'speech' ? (turn ? `${ROUND_LABELS[turn.round]}, ${view.seq} of ${TURN_COUNT}` : '') : SCENE_LABELS[view.scene];

  return (
    <header className={clsx(styles.topbar, view.scene === 'verdict' && styles.gone)}>
      <p className={clsx(styles.plate, view.scene === 'seating' && styles.plateHidden)}>{title}</p>
      <div className={styles.progressWrap}>
        <ProgressLamps played={view.played} seq={view.seq} scene={view.scene} className={styles.lamps} />
        <p className={styles.progress}>{progress}</p>
      </div>
      <div className={styles.tools}>
        {voiceToggle?.supported && (
          <button
            type="button"
            className={styles.tool}
            aria-pressed={voiceToggle.on}
            aria-label="Voices"
            title={voiceToggle.on ? 'Voices are on: the panel reads aloud (V)' : 'Voices are off (V)'}
            onClick={voiceToggle.toggle}
          >
            {voiceToggle.on ? <AudioLines size={20} aria-hidden="true" /> : <AudioLinesOff size={20} aria-hidden="true" />}
          </button>
        )}
        {soundToggle.supported && (
          <button
            type="button"
            className={styles.tool}
            aria-pressed={soundToggle.on}
            aria-label="Sound"
            title={soundToggle.on ? 'Sound is on (M)' : 'Sound is off (M)'}
            onClick={soundToggle.toggle}
          >
            {soundToggle.on ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
          </button>
        )}
        {fullscreen.supported && (
          <button
            type="button"
            className={styles.tool}
            aria-pressed={fullscreen.active}
            aria-label="Full screen"
            title="Full screen (F)"
            onClick={fullscreen.toggle}
          >
            {fullscreen.active ? <Minimize size={20} aria-hidden="true" /> : <Maximize size={20} aria-hidden="true" />}
          </button>
        )}
        {onSkip ? (
          <Button variant="room" size="sm" onClick={onSkip}>Skip to verdict</Button>
        ) : (
          onCancel && <Button variant="room" size="sm" onClick={onCancel}>Cancel</Button>
        )}
      </div>
    </header>
  );
}
