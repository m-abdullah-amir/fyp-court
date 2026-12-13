import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import clsx from 'clsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import VerdictSheet from '../components/verdict/VerdictSheet.jsx';
import VerdictActions from '../components/verdict/VerdictActions.jsx';
import FullDebate from '../components/debate/FullDebate.jsx';
import RerunModal from '../components/debate/RerunModal.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../lib/api.js';
import { STATUS_LABELS, formatDate, scoreBand } from '../lib/format.js';
import { panelLanded } from '../lib/verdict.js';
import styles from './DebateDetail.module.css';

const toEntries = (messages = []) =>
  messages.map((m) => ({
    seq: m.seq,
    round: m.round,
    agentKey: m.agentKey,
    text: m.content,
    provider: m.provider,
    model: m.model,
    evidence: m.evidence ?? null,
  }));

/**
 * A saved debate (from History, or the address the Debate Room leaves behind): the same verdict
 * sheet with no replay, and the transcript in an accordion. Debates that never reached a verdict
 * show what happened, the transcript so far, and how to run it again.
 */
export default function DebateDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const preview = location.state; // { score, title, label } from the History row
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [checked, setChecked] = useState(() => new Set());
  const [rerunOpen, setRerunOpen] = useState(false);
  useDocumentTitle(data?.debate.title ?? preview?.title ?? 'Debate');

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError(null);
    api(`/debates/${id}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => err?.name !== 'AbortError' && setError(err));
    return () => controller.abort();
  }, [id]);

  const entries = useMemo(() => toEntries(data?.messages), [data]);

  // The loading heading is replaced when the debate arrives; keep keyboard focus on the page heading.
  useEffect(() => {
    if (!data && !error) return;
    const active = document.activeElement;
    if (active && active !== document.body && document.contains(active)) return;
    const heading = document.querySelector('main h1');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [data, error]);

  if (error) {
    return (
      <div className={clsx('container', styles.page)}>
        <BackLink />
        {error.status === 404 ? (
          <EmptyState
            door="empty"
            headingLevel={1}
            title="This debate isn't here"
            text="It may have been deleted, or the link is wrong."
            action={<Button to="/history">Back to your history</Button>}
          />
        ) : (
          <EmptyState
            door="empty"
            headingLevel={1}
            title="The debate did not load"
            text={error.code === 'NETWORK_ERROR' ? 'Check your connection, then try again.' : 'Something went wrong on our side. Please try again.'}
            action={<Button onClick={() => navigate(0)}>Try again</Button>}
          />
        )}
      </div>
    );
  }

  if (!data) {
    return (
      <div className={clsx('container', styles.page)} aria-busy="true">
        <BackLink />
        <div className={styles.loading}>
          {preview?.title ? <h1 className={styles.previewTitle}>{preview.title}</h1> : <Skeleton width="60%" height={40} />}
          <div className={styles.previewScore}>
            {preview?.score != null ? (
              <span className={clsx(styles.score, styles[`band_${scoreBand(preview.score)}`])}>{preview.score}</span>
            ) : (
              <Skeleton width={120} height={96} />
            )}
            {preview?.label && <span className={styles.previewLabel}>{preview.label}</span>}
          </div>
          <Skeleton width="80%" height={18} />
          <Skeleton width="65%" height={18} />
          <span className="sr-only" role="status">Loading the debate</span>
        </div>
      </div>
    );
  }

  const { debate, verdict, parent } = data;
  const idea = {
    title: debate.title,
    problem: debate.problem,
    targetUsers: debate.targetUsers,
    techStack: debate.techStack,
    domain: debate.domain,
    document: debate.document ?? null,
  };

  function toggle(title) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  function runAgain() {
    sessionStorage.setItem('fyp.draft', JSON.stringify(idea));
    navigate('/new');
  }

  return (
    <div className={clsx('container', styles.page)}>
      <BackLink />
      {verdict ? (
        <VerdictSheet
          title={debate.title}
          verdict={verdict}
          parent={parent}
          landed={panelLanded(data.messages)}
          checked={checked}
          onToggleImprovement={toggle}
          actions={
            <VerdictActions
              idea={idea}
              verdict={verdict}
              checkedCount={checked.size}
              onRerun={() => setRerunOpen(true)}
            />
          }
        >
          <p className={styles.when}>
            Debated on {formatDate(debate.createdAt)}, {debate.domain}
            {debate.document ? `, from ${debate.document.name}` : ''}.
          </p>
          <FullDebate entries={entries} />
        </VerdictSheet>
      ) : (
        <section className={styles.unfinished} aria-labelledby="unfinished-title">
          <p className={styles.status}>{STATUS_LABELS[debate.status] ?? debate.status}</p>
          <h1 id="unfinished-title" className={styles.title}>{debate.title}</h1>
          <p className={styles.explain}>
            {debate.status === 'running'
              ? 'This debate is still running, probably in another tab. Its verdict appears here when it finishes.'
              : debate.status === 'failed'
                ? 'The panel could not finish this debate, so Titan never gave a verdict. Nothing was wrong with your idea: run it again.'
                : 'This debate was stopped before Titan gave a verdict. What the panel said so far is below.'}
          </p>
          <div className={styles.actions}>
            {debate.status !== 'running' && <Button onClick={runAgain}>Run it again</Button>}
            <Button variant="secondary" to="/history">Back to your history</Button>
          </div>
          <FullDebate entries={entries} defaultOpen={entries.length > 0} />
        </section>
      )}

      {verdict && (
        <RerunModal
          open={rerunOpen}
          onClose={() => setRerunOpen(false)}
          idea={idea}
          improvements={verdict.improvements}
          initialApplied={checked}
          parentDebateId={debate.id}
          parentScore={verdict.totalScore}
        />
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/history" className={clsx(styles.back, 'no-print')}>
      <ArrowLeft size={18} aria-hidden="true" /> History
    </Link>
  );
}
