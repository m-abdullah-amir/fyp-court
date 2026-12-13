import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CircleAlert, Plus, RotateCcw } from 'lucide-react';
import clsx from 'clsx';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import IdeaFields from './IdeaFields.jsx';
import { useIdeaForm } from '../../hooks/useIdeaForm.js';
import { useDocumentUpload } from '../../hooks/useDocumentUpload.js';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { useUsage } from '../../context/UsageContext.jsx';
import { IDEA_RULES, cleanIdea } from '../../lib/validators.js';
import { enterDebate, preloadDoor } from '../../lib/door.js';
import { formatResetTime } from '../../lib/format.js';
import { IMPACT_LABELS } from '../../lib/verdict.js';
import { PRIVACY_LINE } from '../../lib/site.js';
import styles from './RerunModal.module.css';

// "Add" appends an improvement's short title to the problem, as its own line. (With a PDF the
// problem can be empty: then the first one starts the text, with no blank line before it.)
const lineFor = (title) => `\n${title.replace(/[.\s]+$/, '')}.`;
const addLine = (text, title) => (text.trimEnd() ? text.trimEnd() + lineFor(title) : lineFor(title).trimStart());
const removeLine = (text, title) => {
  const line = lineFor(title);
  return text.includes(line) ? text.replace(line, '') : text.replace(line.trimStart(), '').replace(/^\n/, '');
};
const MAX = IDEA_RULES.problem.max;

/**
 * "Improve and re-run": the idea prefilled, each of Titan's improvements with an "Add" button, then
 * a fresh debate linked to this one (parentDebateId), so the new verdict shows the score change.
 * An Add that would take the problem past its character limit is disabled.
 */
export default function RerunModal({ open, onClose, idea, improvements = [], initialApplied, parentDebateId, parentScore }) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { limitReached, usage, refresh: refreshUsage } = useUsage();
  const form = useIdeaForm(idea);
  const [applied, setApplied] = useState(() => new Set());
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState(null);
  const submitRef = useRef(null);
  const upload = useDocumentUpload((doc) => form.setField('document', doc));

  // Each time it opens: the original idea plus the improvements ticked on the verdict sheet.
  // Fetch the door's code while the form is open, so it opens the moment "Start" is pressed.
  useEffect(() => {
    if (open) preloadDoor().catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open || !idea) return;
    const picked = new Set();
    upload.cancel();
    let problem = idea.problem.trimEnd();
    (initialApplied ?? []).forEach((title) => {
      const line = lineFor(title);
      if (problem.length + line.length <= MAX) {
        problem = addLine(problem, title);
        picked.add(title);
      }
    });
    form.reset({ ...idea, problem });
    setApplied(picked);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function toggle(title) {
    const next = new Set(applied);
    if (next.has(title)) {
      next.delete(title);
      form.setField('problem', removeLine(form.values.problem, title));
    } else {
      next.add(title);
      form.setField('problem', addLine(form.values.problem, title));
    }
    form.touch('problem');
    setApplied(next);
  }

  async function submit(e) {
    e?.preventDefault();
    if (launching || upload.reading || !form.attemptSubmit() || limitReached) return;
    setLaunching(true);
    setError(null);
    try {
      await enterDebate({ idea: cleanIdea(form.values), parentDebateId, parentScore, from: submitRef.current, navigate, reduced });
    } catch (err) {
      setLaunching(false);
      if (err?.name === 'AbortError') return;
      if (err.code === 'VALIDATION_ERROR' && err.fields) form.setServerErrors(err.fields);
      if (err.code === 'DAILY_LIMIT') refreshUsage();
      setError(err);
    }
  }

  const problemLength = form.values.problem.trimEnd().length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={RotateCcw}
      title="Improve and re-run"
      description="Add Titan's improvements or edit the idea yourself, then run a fresh debate. The new verdict shows how the score changed."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={launching}>Cancel</Button>
          <Button ref={submitRef} type="submit" form="rerun-form" disabled={limitReached || upload.reading} loading={launching}>
            Start the new debate
          </Button>
        </>
      }
    >
      <form id="rerun-form" onSubmit={submit} noValidate className={styles.form}>
        {improvements.length > 0 && (
          <section className={styles.suggestions} aria-labelledby="rerun-improvements">
            <h3 id="rerun-improvements" className={styles.legend}>Titan&apos;s improvements</h3>
            <ul className={styles.list}>
              {improvements.map((imp) => {
                const on = applied.has(imp.title);
                const tooLong = !on && problemLength + lineFor(imp.title).length > MAX;
                return (
                  <li key={imp.title} className={clsx(styles.item, on && styles.itemOn)}>
                    <div className={styles.itemText}>
                      <span className={styles.itemTitle}>{imp.title}</span>
                      <span className={styles.itemMeta}>
                        {IMPACT_LABELS[imp.impact] ?? IMPACT_LABELS.medium}
                        {tooLong && ', too long to add: shorten the problem first'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.add}
                      aria-pressed={on}
                      disabled={tooLong}
                      onClick={() => toggle(imp.title)}
                      aria-label={`${on ? 'Remove' : 'Add'} "${imp.title}"`}
                    >
                      {on ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                      {on ? 'Added' : 'Add'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <IdeaFields
          idPrefix="rerun"
          values={form.values}
          errors={form.errors}
          onChange={form.setField}
          onBlur={form.touch}
          disabled={launching}
          upload={upload}
          onRemoveDocument={() => {
            upload.cancel();
            form.setField('document', null);
          }}
        />

        {error && (
          <p className={styles.error} role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <span>
              {error.code === 'DAILY_LIMIT'
                ? `That's all for today. The panel is back at ${formatResetTime(error.resetsAt)}.`
                : error.code === 'DEBATE_RUNNING'
                  ? 'Another debate is still running. Let it finish, then try again.'
                  : error.code === 'NETWORK_ERROR'
                    ? "Can't reach the panel. Check your connection and try again."
                    : `${error.message || 'The debate did not start.'} Please try again.`}
            </span>
          </p>
        )}

        {limitReached ? (
          <p className={styles.limit} role="status">
            You have used today&apos;s {usage?.limit} debates. The panel is back at {formatResetTime(usage?.resetsAt)}.
          </p>
        ) : (
          <p className={styles.privacy}>{PRIVACY_LINE}</p>
        )}
      </form>
    </Modal>
  );
}
