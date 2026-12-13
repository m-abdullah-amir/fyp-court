import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, RotateCcw, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import IdeaFields from './IdeaFields.jsx';
import { useIdeaForm } from '../../hooks/useIdeaForm.js';
import { useUsage } from '../../context/UsageContext.jsx';
import { cleanIdea } from '../../lib/validators.js';
import { pendingDebate } from '../../lib/debateSession.js';
import { formatResetTime } from '../../lib/format.js';
import { PRIVACY_LINE } from '../../lib/site.js';
import styles from './RerunModal.module.css';

// An applied suggestion becomes one line at the end of the problem text.
const lineFor = (title) => `\n${title.replace(/[.\s]+$/, '')}.`;

/**
 * "Improve and re-run": the idea prefilled, Titan's improvements as chips that add themselves to the
 * problem text, then a fresh debate linked to this one (so the new verdict shows the score change).
 */
export default function RerunModal({ open, onClose, idea, improvements = [], initialApplied, parentDebateId, parentScore }) {
  const navigate = useNavigate();
  const { limitReached, usage } = useUsage();
  const form = useIdeaForm(idea);
  const [applied, setApplied] = useState(() => new Set());

  // Each time the modal opens: start from the original idea plus any suggestions picked on the verdict.
  useEffect(() => {
    if (!open || !idea) return;
    const picked = new Set(initialApplied ?? []);
    let problem = idea.problem;
    picked.forEach((title) => {
      problem += lineFor(title);
    });
    form.reset({ ...idea, problem });
    setApplied(picked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function toggle(title) {
    const line = lineFor(title);
    const next = new Set(applied);
    if (next.has(title)) {
      next.delete(title);
      form.setField('problem', form.values.problem.replace(line, ''));
    } else {
      next.add(title);
      form.setField('problem', form.values.problem.trimEnd() + line);
    }
    form.touch('problem');
    setApplied(next);
  }

  function submit(e) {
    e?.preventDefault();
    if (!form.attemptSubmit() || limitReached) return;
    pendingDebate.set({ idea: cleanIdea(form.values), parentDebateId, parentScore });
    onClose();
    navigate('/debate', { state: { run: Date.now() } });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={RotateCcw}
      title="Improve and re-run"
      description="Apply Titan's suggestions or edit the idea yourself, then run a fresh debate. The new verdict shows how the score changed."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="rerun-form" iconRight={Sparkles} disabled={limitReached}>
            Run the improved debate
          </Button>
        </>
      }
    >
      <form id="rerun-form" onSubmit={submit} noValidate className={styles.form}>
        {improvements.length > 0 && (
          <fieldset className={styles.suggestions}>
            <legend className={styles.legend}>Apply suggestions</legend>
            <div className={styles.chips}>
              {improvements.map((imp) => {
                const on = applied.has(imp.title);
                return (
                  <button
                    key={imp.title}
                    type="button"
                    className={clsx(styles.chip, on && styles.chipOn)}
                    aria-pressed={on}
                    onClick={() => toggle(imp.title)}
                  >
                    {on ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                    {imp.title}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <IdeaFields idPrefix="rerun" values={form.values} errors={form.errors} onChange={form.setField} onBlur={form.touch} />

        {limitReached ? (
          <p className={styles.limit} role="alert">
            You have used today&apos;s {usage?.limit} debates. The panel is back at {formatResetTime(usage?.resetsAt)}.
          </p>
        ) : (
          <p className={styles.privacy}>{PRIVACY_LINE}</p>
        )}
      </form>
    </Modal>
  );
}
