import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { Maximize, Minimize, Volume2, VolumeX } from 'lucide-react';
import clsx from 'clsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import Arch from '../components/courtyard/Arch.jsx';
import Bench from '../components/courtyard/Bench.jsx';
import RoomStage from '../components/room/RoomStage.jsx';
import { DuskView, SeatingView, SpeechView } from '../components/room/RoomViews.jsx';
import TranscriptDrawer from '../components/room/TranscriptDrawer.jsx';
import RerunModal from '../components/debate/RerunModal.jsx';
import FullDebate from '../components/debate/FullDebate.jsx';
import VerdictSheet from '../components/verdict/VerdictSheet.jsx';
import VerdictActions from '../components/verdict/VerdictActions.jsx';
import Logo from '../components/ui/Logo.jsx';
import { useDebateFeed } from '../hooks/useDebateFeed.js';
import { useDebatePlayer } from '../hooks/useDebatePlayer.js';
import { useFullscreen, useRoomKeys, useSoundToggle } from '../hooks/useRoomControls.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useUsage } from '../context/UsageContext.jsx';
import { pendingDebate } from '../lib/debateSession.js';
import { door } from '../lib/door.js';
import { AGENTS, ROUND_LABELS, TURN_COUNT, turnFor } from '../lib/agents.js';
import { sound } from '../lib/sound.js';
import { formatElapsed, formatResetTime } from '../lib/format.js';
import { panelLanded } from '../lib/verdict.js';
import { DUR, EASE_BIG, VERDICT } from '../lib/motion.js';
import styles from './DebateRoom.module.css';

const SEATING_ROOM = { key: 'seating', color: 'var(--seating-bg)', enter: 'none' };
const SHADOW_STEP_PX = 44; // how far the pergola shadow slides over one speech
const EXPECTED_WORDS = 90; // a full speech; the slide stops early if the speech is shorter

// A new navigation to /debate (for example "Improve and re-run") gets a fresh room.
export default function DebateRoomPage() {
  const location = useLocation();
  return <DebateRoom key={location.key} viaDoor={Boolean(location.state?.door)} />;
}

function DebateRoom({ viaDoor }) {
  useDocumentTitle('Debate room');
  const navigate = useNavigate();
  const { refresh: refreshUsage } = useUsage();
  const [launch] = useState(() => pendingDebate.peek());
  const { feed, buffers, start, cancel } = useDebateFeed();
  const onCue = useCallback((scene) => {
    if (scene === 'speech') sound.whoosh();
  }, []);
  const { view, begin, next, skipToVerdict, setSpeed } = useDebatePlayer({ feed, buffers, onCue });
  const soundToggle = useSoundToggle();
  const fullscreen = useFullscreen();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [rerunOpen, setRerunOpen] = useState(false);
  const [added, setAdded] = useState(() => new Set());
  const [stamped, setStamped] = useState(false);
  const [now, setNow] = useState(Date.now());
  const lastRoomRef = useRef(null);

  const idea = feed.idea ?? launch?.idea;
  const serverRunning = feed.status === 'connecting' || feed.status === 'streaming';
  const playing = !['idle', 'verdict', 'error'].includes(view.scene);

  // Start once. The short delay makes React StrictMode's mount/unmount/mount harmless.
  // Arriving through the door, the request is already running: pick up its events.
  useEffect(() => {
    if (!launch) return undefined;
    const timer = setTimeout(() => {
      pendingDebate.take();
      begin();
      start({ idea: launch.idea, parentDebateId: launch.parentDebateId ?? null, run: launch.run ?? null });
    }, 50);
    return () => clearTimeout(timer);
  }, [launch, begin, start]);

  // The room is drawn under the door now: let the door fade away.
  useEffect(() => {
    if (!viaDoor) return undefined;
    const frame = requestAnimationFrame(() => door.release());
    return () => cancelAnimationFrame(frame);
  }, [viaDoor]);

  // The daily allowance changes when a debate starts and when it ends.
  useEffect(() => {
    if (['streaming', 'done', 'error'].includes(feed.status)) refreshUsage();
  }, [feed.status, refreshUsage]);

  // Once the verdict is on screen the address becomes the saved debate's, so a refresh (or Back from
  // a later page) opens the saved verdict instead of an empty room.
  useEffect(() => {
    if (view.scene !== 'verdict' || !feed.debateId) return;
    window.history.replaceState(window.history.state, '', `/debates/${feed.debateId}`);
  }, [view.scene, feed.debateId]);

  // Elapsed time, shown in the transcript drawer.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  // Closing or refreshing the tab while the panel is still writing stops the debate: ask first.
  useEffect(() => {
    if (!serverRunning) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [serverRunning]);

  // ---- What the room shows ----
  const room = useMemo(() => {
    let nextRoom;
    if (view.scene === 'dusk' || view.scene === 'verdict') nextRoom = { key: 'dusk', color: 'var(--night)', enter: 'fade' };
    else if (view.scene === 'error') nextRoom = lastRoomRef.current ?? SEATING_ROOM;
    else if (view.seq > 0 && view.scene !== 'seating') {
      const { agentKey } = turnFor(view.seq);
      const agent = AGENTS[agentKey];
      nextRoom = { key: `s${view.seq}`, color: agent.color, enter: 'arch', from: agentKey, burst: agent.nameColor };
    } else nextRoom = SEATING_ROOM;
    if (lastRoomRef.current?.key === nextRoom.key) return lastRoomRef.current;
    lastRoomRef.current = nextRoom;
    return nextRoom;
  }, [view.scene, view.seq]);

  const atDusk = room.key === 'dusk';
  const turn = view.seq ? turnFor(view.seq) : null;
  const round = view.scene === 'rebuttals' ? 2 : turn?.round ?? 1;
  const activeKey = view.scene === 'speech' ? turn.agentKey : null;
  const thinkingKey = view.scene === 'speech' && view.phase === 'waiting' ? activeKey : null;

  const shownWords = view.phase === 'holding' ? EXPECTED_WORDS : Math.min(view.words, EXPECTED_WORDS);
  const shadow = {
    angle: round === 2 ? 55 : 35,
    travel: view.scene === 'speech' ? (view.played.length + shownWords / EXPECTED_WORDS) * SHADOW_STEP_PX : view.played.length * SHADOW_STEP_PX,
    visible: !atDusk,
    instant: view.scene === 'rebuttals',
  };

  // Finished speeches: the transcript drawer and the screen-reader log.
  const finished = useMemo(() => {
    const seqs = [...view.played];
    if (view.scene === 'speech' && view.phase === 'holding' && !seqs.includes(view.seq)) seqs.push(view.seq);
    return seqs.map((seq) => {
      const m = feed.messages[seq];
      const t = turnFor(seq);
      return {
        seq,
        round: t.round,
        agentKey: t.agentKey,
        text: buffers.get(seq).text.trim(),
        provider: m?.provider,
        model: m?.model,
        fallback: m?.fallback,
        cut: Boolean(m && !m.complete),
      };
    });
  }, [view.played, view.scene, view.phase, view.seq, feed.messages, buffers]);

  const renderContent = (key, { leaving }) => {
    if (key === 'seating') return <SeatingView title={idea?.title} leaving={leaving} instant={viaDoor} />;
    if (key === 'dusk') return <DuskView judge={feed.judge} leaving={leaving} />;
    const seq = Number(key.slice(1));
    return (
      <SpeechView
        seq={seq}
        message={feed.messages[seq]}
        buffers={buffers}
        view={view}
        leaving={leaving}
        thinking={view.scene === 'speech' && view.seq === seq && view.phase === 'waiting'}
      />
    );
  };

  // ---- Controls ----
  const canNext = view.scene === 'speech' || view.scene === 'rebuttals';
  const canCancel = serverRunning && playing;
  const canSkip = feed.status === 'done' && ['seating', 'speech', 'rebuttals'].includes(view.scene);
  const keyHandlers = useMemo(
    () => ({ next: canNext ? next : undefined, fullscreen: fullscreen.toggle, sound: soundToggle.toggle }),
    [canNext, next, fullscreen.toggle, soundToggle.toggle],
  );
  useRoomKeys(keyHandlers, Boolean(launch));

  if (!launch) return <NoDebate />;

  const progressLabel = {
    seating: 'Taking their seats',
    speech: turn ? `${ROUND_LABELS[turn.round]}, ${view.seq} of ${TURN_COUNT}` : '',
    rebuttals: 'Rebuttals',
    dusk: "Titan's verdict",
    verdict: "Titan's verdict",
    error: 'Debate stopped',
    idle: '',
  }[view.scene];

  let speakerStatus = '';
  if (activeKey) {
    const a = AGENTS[activeKey];
    speakerStatus = `${a.name}, ${a.title.toLowerCase()}, ${view.phase === 'waiting' ? 'is writing' : 'is speaking'}.`;
  } else if (view.scene === 'dusk') speakerStatus = 'Titan is weighing the arguments.';
  else if (view.scene === 'rebuttals') speakerStatus = 'Round 2: rebuttals.';

  function retry() {
    begin();
    start({ idea, parentDebateId: launch.parentDebateId ?? null });
  }

  function editIdea() {
    sessionStorage.setItem('fyp.draft', JSON.stringify(idea));
    navigate('/new');
  }

  function toggleImprovement(title) {
    setAdded((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(title)) nextSet.delete(title);
      else nextSet.add(title);
      return nextSet;
    });
  }

  const elapsed = feed.startedAt ? (feed.finishedAt && !playing ? feed.finishedAt : now) - feed.startedAt : 0;

  return (
    <main id="main" tabIndex={-1} className={styles.room} data-scene={view.scene} data-print="page">
      <RoomStage room={room} renderContent={renderContent} shadow={shadow}>
        <header className={clsx(styles.topbar, view.scene === 'verdict' && styles.topbarGone)}>
          <p className={clsx(styles.plate, view.scene === 'seating' && styles.plateHidden)}>{idea.title}</p>
          <p className={styles.progress}>{progressLabel}</p>
          <div className={styles.tools}>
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
            {canSkip ? (
              <Button variant="room" size="sm" onClick={skipToVerdict}>Skip to verdict</Button>
            ) : (
              canCancel && <Button variant="room" size="sm" onClick={() => setConfirmCancel(true)}>Cancel</Button>
            )}
          </div>
        </header>

        {canNext && (
          <div className={styles.controls}>
            <div className={styles.speed} role="group" aria-label="Reading speed">
              {[1, 2].map((n) => (
                <button key={n} type="button" aria-pressed={view.speed === n} onClick={() => setSpeed(n)}>
                  {n}x
                </button>
              ))}
            </div>
            <button type="button" className={styles.next} onClick={next} aria-describedby="next-hint">
              Next speaker <kbd className={styles.kbd}>Space</kbd>
            </button>
            <span id="next-hint" className="sr-only">
              Press once to show the whole speech, again to move to the next speaker.
            </span>
          </div>
        )}

        <AnimatePresence>
          {view.scene === 'error' && <RoomError key="error" error={feed.error} onRetry={retry} onEdit={editIdea} />}
        </AnimatePresence>
      </RoomStage>

      <Bench activeKey={activeKey} thinkingKey={thinkingKey} dusk={atDusk} rise={!viaDoor}>
        <button type="button" className={styles.transcriptBtn} onClick={() => setTranscriptOpen(true)}>
          Transcript <span className={styles.count}>{finished.length}</span>
        </button>
      </Bench>

      <AnimatePresence>
        {view.scene === 'rebuttals' && (
          <m.div
            key="rebuttals"
            className={styles.rebuttals}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            aria-hidden="true"
          >
            <p className={styles.rebuttalsRound}>Round 2</p>
            <p className={styles.rebuttalsTitle}>Rebuttals</p>
          </m.div>
        )}
      </AnimatePresence>

      {view.scene === 'verdict' && feed.verdict && (
        <m.section
          className={styles.sheetScroll}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: DUR.small }}
          aria-label="Verdict"
          data-print="sheet"
        >
          <div className={clsx(styles.sheetBar, 'no-print')}>
            <a href="/new" className={styles.sheetHome} onClick={(e) => { e.preventDefault(); navigate('/new'); }}>
              <Logo compact />
            </a>
            <Button variant="secondary" size="sm" to="/new">New debate</Button>
          </div>
          <m.div
            className={styles.sheet}
            initial={{ y: 80 }}
            animate={{ y: 0 }}
            transition={{ duration: VERDICT.sheetRise, ease: EASE_BIG }}
          >
            <VerdictSheet
              title={idea.title}
              verdict={feed.verdict}
              parent={feed.parent}
              landed={panelLanded(finished)}
              live
              startDelay={VERDICT.sheetRise}
              checked={added}
              onToggleImprovement={toggleImprovement}
              onStamped={() => setStamped(true)}
              actions={
                <VerdictActions
                  idea={idea}
                  verdict={feed.verdict}
                  checkedCount={added.size}
                  ready={stamped}
                  onRerun={() => setRerunOpen(true)}
                />
              }
            >
              <FullDebate entries={finished} />
            </VerdictSheet>
          </m.div>
        </m.section>
      )}

      {/* Screen readers: who is speaking, and each speech once it has finished (not word by word). */}
      <p className="sr-only" role="status">{speakerStatus}</p>
      <div className="sr-only" role="log" aria-live="polite" aria-label="Finished speeches">
        {finished.map((e) => (
          <p key={e.seq}>
            {AGENTS[e.agentKey].name}, {AGENTS[e.agentKey].title.toLowerCase()}: {e.text}
          </p>
        ))}
      </div>

      <TranscriptDrawer
        open={transcriptOpen}
        onClose={() => setTranscriptOpen(false)}
        entries={finished}
        meta={`${finished.length} of ${TURN_COUNT} speeches, ${formatElapsed(elapsed)} so far`}
      />

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        size="sm"
        title="Stop this debate?"
        description="The panel stops where it is, and the debate is saved in your history as interrupted."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep going</Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmCancel(false);
                cancel();
              }}
            >
              Stop the debate
            </Button>
          </>
        }
      />

      {feed.verdict && (
        <RerunModal
          open={rerunOpen}
          onClose={() => setRerunOpen(false)}
          idea={idea}
          improvements={feed.verdict.improvements}
          initialApplied={added}
          parentDebateId={feed.debateId}
          parentScore={feed.verdict.totalScore}
        />
      )}
    </main>
  );
}

/** Calm error panel in the room: what happened and what to do next. Never a raw error. */
function RoomError({ error, onRetry, onEdit }) {
  const code = error?.code;
  let title = 'The debate stopped';
  let text = error?.message || 'Something went wrong. Please try again.';
  let canRetry = error?.retryable !== false;

  if (code === 'DAILY_LIMIT') {
    title = "That's all for today";
    text = `${error.message} The panel is back at ${formatResetTime(error.resetsAt)}.`;
    canRetry = false;
  } else if (code === 'DEBATE_RUNNING') {
    title = 'Another debate is still running';
    text = 'Let it finish, or cancel it in the other tab, then try again.';
  } else if (code === 'CANCELLED') {
    title = 'You stopped the debate';
  } else if (code === 'NETWORK_ERROR' || code === 'CONNECTION_LOST') {
    title = 'Connection lost';
  } else if (code === 'VALIDATION_ERROR') {
    title = 'The idea needs a fix';
    text = 'Some answers are not valid. Edit the idea and try again.';
    canRetry = false;
  }

  return (
    <m.section
      className={styles.error}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: DUR.small }}
      role="alert"
    >
      <h2 className={styles.errorTitle}>{title}</h2>
      <p className={styles.errorText}>{text}</p>
      <div className={styles.errorActions}>
        {canRetry && <Button onClick={onRetry}>Try again</Button>}
        <Button variant="secondary" onClick={onEdit}>Edit the idea</Button>
        <Button variant="ghost" to="/history">View history</Button>
      </div>
    </m.section>
  );
}

/** Reached by refreshing or opening /debate directly: an empty doorway and the way out. */
function NoDebate() {
  return (
    <main id="main" tabIndex={-1} className={styles.empty}>
      <Arch tone="empty" width={120} label="" />
      <div className={styles.emptyText}>
        <h1>No debate is running</h1>
        <p>Refreshing the page stops a live debate. If one had started, it is in your history as interrupted.</p>
        <div className={styles.emptyActions}>
          <Button to="/new">Start a new debate</Button>
          <Button to="/history" variant="secondary">View history</Button>
        </div>
      </div>
    </main>
  );
}
