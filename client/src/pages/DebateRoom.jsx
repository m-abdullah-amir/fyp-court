import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, ChevronDown, ClipboardCopy, Download, History as HistoryIcon, PenLine, RotateCcw, Square, Timer, Wifi,
} from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Stage from '../components/debate/Stage.jsx';
import OrbStrip from '../components/debate/OrbStrip.jsx';
import Transcript from '../components/debate/Transcript.jsx';
import RoundIndicator from '../components/debate/RoundIndicator.jsx';
import DeliberationScreen from '../components/debate/DeliberationScreen.jsx';
import RerunModal from '../components/debate/RerunModal.jsx';
import VerdictPanel from '../components/verdict/VerdictPanel.jsx';
import { useDebateStream } from '../hooks/useDebateStream.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { useUsage } from '../context/UsageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { pendingDebate } from '../lib/debateSession.js';
import { buildSummary } from '../lib/summary.js';
import { formatElapsed, formatResetTime } from '../lib/format.js';
import { EASE_OUT } from '../lib/motion.js';
import styles from './DebateRoom.module.css';

const RUNNING = ['connecting', 'debating', 'deliberating'];

// A new navigation to /debate (e.g. "Improve and re-run" from this page) gets a fresh room.
export default function DebateRoomPage() {
  const location = useLocation();
  return <DebateRoom key={location.key} />;
}

function DebateRoom() {
  const navigate = useNavigate();
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 1024px)');
  const { refresh: refreshUsage } = useUsage();
  const [launch] = useState(() => pendingDebate.peek());
  const { state, buffers, start, cancel, onRevealStart, onRevealDone } = useDebateStream();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [rerunOpen, setRerunOpen] = useState(false);
  const [added, setAdded] = useState(() => new Set());
  const [showTranscript, setShowTranscript] = useState(false);
  const [now, setNow] = useState(Date.now());

  const { status, idea, messages, rounds, round, verdict, parent, error } = state;
  const running = RUNNING.includes(status);
  const showVerdict = (status === 'verdict' || status === 'done') && verdict;
  const active = messages.find((m) => m.seq === state.activeSeq);

  // Start once. The short delay makes React StrictMode's mount/unmount/mount in development harmless.
  useEffect(() => {
    if (!launch) return undefined;
    const timer = setTimeout(() => {
      pendingDebate.take();
      start({ idea: launch.idea, parentDebateId: launch.parentDebateId ?? null });
    }, 50);
    return () => clearTimeout(timer);
  }, [launch, start]);

  // The daily allowance changes when a debate starts and when it ends.
  useEffect(() => {
    if (status === 'debating' || status === 'done' || status === 'error') refreshUsage();
  }, [status, refreshUsage]);

  // Elapsed-time ticker.
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  // Closing or refreshing the tab mid-debate stops it: ask first.
  useEffect(() => {
    if (!running) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [running]);

  // When the verdict arrives, bring the top of the page into view for the reveal.
  useEffect(() => {
    if (showVerdict) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [showVerdict]);

  if (!launch) {
    return (
      <div className="container page">
        <EmptyState
          title="No debate is running"
          text="Refreshing the page stops a live debate. If one had started, it is in your history as Interrupted."
          action={
            <div className={styles.emptyActions}>
              <Button to="/new" iconLeft={PenLine}>Start a new debate</Button>
              <Button to="/history" variant="secondary" iconLeft={HistoryIcon}>View history</Button>
            </div>
          }
        />
      </div>
    );
  }

  const shownIdea = idea ?? launch.idea;
  const elapsed = state.startedAt ? (state.finishedAt ?? now) - state.startedAt : 0;

  function retry() {
    start({ idea: shownIdea, parentDebateId: launch.parentDebateId ?? null });
  }

  function editIdea() {
    sessionStorage.setItem('fyp.draft', JSON.stringify(shownIdea));
    navigate('/new');
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(buildSummary(shownIdea, verdict));
      toast.success('Summary copied', 'Paste it into a message or your proposal notes.');
    } catch {
      toast.error('Could not copy', 'Your browser blocked clipboard access.');
    }
  }

  function toggleImprovement(title) {
    setAdded((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <div className={styles.headMain}>
          <p className="eyebrow">{showVerdict ? 'Verdict' : 'Debate room'}</p>
          <h1 className={styles.title}>{shownIdea.title}</h1>
          <div className={styles.meta}>
            <Badge size="sm" tone="primary">{shownIdea.domain}</Badge>
            {launch.parentDebateId && <Badge size="sm" icon={RotateCcw}>Re-run</Badge>}
          </div>
        </div>
        <div className={`${styles.headSide} no-print`}>
          <RoundIndicator status={status} round={round} />
          <span className={styles.elapsed} aria-label={`Elapsed time ${formatElapsed(elapsed)}`}>
            <Timer size={14} aria-hidden="true" />
            {formatElapsed(elapsed)}
          </span>
          {running && (
            <Button variant="secondary" size="sm" iconLeft={Square} onClick={() => setConfirmCancel(true)}>
              Cancel
            </Button>
          )}
        </div>
      </header>

      <AnimatePresence mode="wait">
        {showVerdict ? (
          <motion.div
            key="verdict"
            className={styles.verdictView}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          >
            <div className="print-only">
              <p>FYP Debate Panel verdict for "{shownIdea.title}" ({shownIdea.domain})</p>
            </div>
            <VerdictPanel
              verdict={verdict}
              parent={parent}
              live
              addedImprovements={added}
              onToggleImprovement={toggleImprovement}
            >
              <motion.div
                className={`${styles.actions} no-print`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: status === 'done' ? 1 : 0, y: status === 'done' ? 0 : 16 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <Button iconLeft={RotateCcw} onClick={() => setRerunOpen(true)} disabled={status !== 'done'}>
                  Improve and re-run{added.size ? ` (${added.size})` : ''}
                </Button>
                <Button variant="secondary" iconLeft={ClipboardCopy} onClick={copySummary}>Copy summary</Button>
                <Button variant="secondary" iconLeft={Download} onClick={() => window.print()}>Download as PDF</Button>
                <Button variant="ghost" iconLeft={HistoryIcon} to="/history">View history</Button>
              </motion.div>
            </VerdictPanel>

            <section className={styles.fullDebate}>
              <button
                type="button"
                className={`${styles.accordion} no-print`}
                aria-expanded={showTranscript}
                aria-controls="full-debate"
                onClick={() => setShowTranscript((v) => !v)}
              >
                <span>{showTranscript ? 'Hide the full debate' : 'Show the full debate'}</span>
                <ChevronDown size={18} aria-hidden="true" className={showTranscript ? styles.chevronOpen : undefined} />
              </button>
              {/* Collapsed on screen, but always included when printing to PDF. */}
              <div id="full-debate" className={showTranscript ? undefined : styles.collapsed}>
                <motion.div
                  key={String(showTranscript)}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <Transcript messages={messages} rounds={rounds} />
                </motion.div>
              </div>
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="room"
            className={styles.room}
            exit={{ opacity: 0, scale: 0.98, y: -12 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          >
            {isWide ? (
              <div className={styles.stageCol}>
                <Stage title={shownIdea.title} status={status} activeKey={active?.agentKey} activePhase={active?.phase} />
              </div>
            ) : (
              <div className={styles.stripWrap}>
                <OrbStrip status={status} activeKey={active?.agentKey} activePhase={active?.phase} />
              </div>
            )}
            <div className={styles.transcriptCol}>
              <Transcript
                live
                messages={messages}
                rounds={rounds}
                buffers={buffers}
                onRevealStart={onRevealStart}
                onRevealDone={onRevealDone}
              >
                {status === 'connecting' && (
                  <motion.p key="connecting" className={styles.connecting} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    The panel is taking their seats...
                  </motion.p>
                )}
                {status === 'deliberating' && <DeliberationScreen key="deliberation" judge={state.judge} />}
                {status === 'error' && (
                  <ErrorPanel key="error" error={error} onRetry={retry} onEdit={editIdea} />
                )}
              </Transcript>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        size="sm"
        icon={Square}
        tone="danger"
        title="Stop this debate?"
        description="The panel stops mid-sentence and the debate is saved as interrupted."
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

      {verdict && (
        <RerunModal
          open={rerunOpen}
          onClose={() => setRerunOpen(false)}
          idea={shownIdea}
          improvements={verdict.improvements}
          initialApplied={added}
          parentDebateId={state.debateId}
          parentScore={verdict.totalScore}
        />
      )}
    </div>
  );
}

/** Calm, friendly error panel at the end of the (kept) partial transcript. Never shows raw errors. */
function ErrorPanel({ error, onRetry, onEdit }) {
  const code = error?.code;
  let title = 'The debate stopped';
  let text = error?.message || 'Something went wrong. Please try again.';
  let canRetry = error?.retryable !== false;
  let Icon = AlertTriangle;

  if (code === 'DAILY_LIMIT') {
    title = 'That is all for today';
    text = `${error.message} The panel is back at ${formatResetTime(error.resetsAt)}.`;
    canRetry = false;
  } else if (code === 'DEBATE_RUNNING') {
    title = 'Another debate is still running';
    text = 'Let it finish (or cancel it in the other tab), then try again.';
  } else if (code === 'CANCELLED') {
    title = 'You stopped the debate';
  } else if (code === 'NETWORK_ERROR' || code === 'CONNECTION_LOST') {
    Icon = Wifi;
    title = 'Connection lost';
  } else if (code === 'VALIDATION_ERROR') {
    title = 'The idea needs a fix';
    text = 'Some fields are not valid. Edit the idea and try again.';
    canRetry = false;
  }

  return (
    <motion.section
      className={styles.errorPanel}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      role="alert"
    >
      <span className={styles.errorIcon} aria-hidden="true">
        <Icon size={22} />
      </span>
      <div className={styles.errorBody}>
        <h2 className={styles.errorTitle}>{title}</h2>
        <p className={styles.errorText}>{text}</p>
        <div className={styles.errorActions}>
          {canRetry && <Button iconLeft={RotateCcw} onClick={onRetry}>Try again</Button>}
          <Button variant="secondary" iconLeft={PenLine} onClick={onEdit}>Edit the idea</Button>
          <Button variant="ghost" iconLeft={HistoryIcon} to="/history">View history</Button>
        </div>
      </div>
    </motion.section>
  );
}
