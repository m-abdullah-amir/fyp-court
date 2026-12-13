import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Gavel, Lightbulb, ShieldCheck, Swords, Zap } from 'lucide-react';
import clsx from 'clsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import AgentAvatar from '../components/debate/AgentAvatar.jsx';
import IdeaFields from '../components/debate/IdeaFields.jsx';
import { EMPTY_IDEA, useIdeaForm } from '../hooks/useIdeaForm.js';
import { useReducedMotion } from '../hooks/useReducedMotion.js';
import { useUsage } from '../context/UsageContext.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../lib/api.js';
import { cleanIdea } from '../lib/validators.js';
import { pendingDebate } from '../lib/debateSession.js';
import { formatResetTime } from '../lib/format.js';
import { AGENTS, PANEL } from '../lib/agents.js';
import { PRIVACY_LINE } from '../lib/site.js';
import { EASE_OUT, fadeUp, stagger } from '../lib/motion.js';
import styles from './NewDebate.module.css';

const DRAFT_KEY = 'fyp.draft';
const FILL_FIELDS = ['title', 'problem', 'targetUsers', 'techStack'];

function loadDraft() {
  try {
    return { ...EMPTY_IDEA, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') };
  } catch {
    return EMPTY_IDEA;
  }
}

/** What the preview panel says, based on the field the user last touched. */
function previewLine(form, lastField) {
  const ok = (f) => !form.allErrors[f];
  if (form.isValid) return { agent: 'judge', text: 'Titan is ready to chair. Press start when you are.' };
  switch (lastField) {
    case 'title':
      return { agent: 'advocate', text: ok('title') ? 'Valeria is already warming up...' : 'Valeria is waiting for a title worth championing...' };
    case 'problem':
      return { agent: 'skeptic', text: ok('problem') ? 'Fox is reading your problem statement very closely...' : 'Fox wants a problem with real detail. Who loses what, and how often?' };
    case 'targetUsers':
      return { agent: 'advocate', text: 'Valeria likes that you named your users.' };
    case 'techStack':
      return { agent: 'engineer', text: 'Jude is checking your stack...' };
    case 'domain':
      return { agent: 'judge', text: form.values.domain ? `Titan notes the domain: ${form.values.domain}.` : 'Titan needs a domain to file this under.' };
    default:
      return { agent: null, text: 'The panel is waiting for your idea...' };
  }
}

export default function NewDebate() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { user } = useAuth();
  const { usage, left, limitReached } = useUsage();
  const form = useIdeaForm(loadDraft());
  const [examples, setExamples] = useState(null); // null = loading
  const [activeExample, setActiveExample] = useState(null);
  const [lastField, setLastField] = useState(null);
  const [launching, setLaunching] = useState(false);
  const fillFrame = useRef(0);
  const formRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    api('/examples', { auth: false, signal: controller.signal })
      .then((res) => setExamples(res.items))
      .catch((err) => err?.name !== 'AbortError' && setExamples([]));
    return () => controller.abort();
  }, []);

  // Keep a draft for this browser tab, so leaving the page doesn't lose the idea.
  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form.values));
  }, [form.values]);

  useEffect(() => () => cancelAnimationFrame(fillFrame.current), []);

  function onChange(name, value) {
    cancelAnimationFrame(fillFrame.current);
    form.setField(name, value);
    setLastField(name);
    setActiveExample(null);
  }

  /** "Try an example": types the example into the fields with a quick staggered fill. */
  function fillExample(example) {
    cancelAnimationFrame(fillFrame.current);
    setActiveExample(example.id);
    setLastField(null);
    const target = { title: example.title, problem: example.problem, targetUsers: example.targetUsers, techStack: example.techStack, domain: example.domain };
    form.reset({ ...EMPTY_IDEA });
    if (reduced) {
      form.setValues(target);
      return;
    }
    const STAGGER = 110;
    const DURATION = 480;
    const total = (FILL_FIELDS.length - 1) * STAGGER + DURATION;
    const start = performance.now();
    const ease = (p) => 1 - (1 - p) ** 3;
    const tick = (now) => {
      const t = now - start;
      const next = { domain: t > STAGGER * 2 ? target.domain : '' };
      FILL_FIELDS.forEach((f, i) => {
        const p = Math.min(1, Math.max(0, (t - i * STAGGER) / DURATION));
        next[f] = target[f].slice(0, Math.round(target[f].length * ease(p)));
      });
      form.setValues(next);
      if (t < total) fillFrame.current = requestAnimationFrame(tick);
      else form.setValues(target);
    };
    fillFrame.current = requestAnimationFrame(tick);
  }

  function submit(e) {
    e.preventDefault();
    if (launching) return;
    if (!form.attemptSubmit()) {
      const first = ['title', 'problem', 'targetUsers', 'techStack', 'domain'].find((f) => form.allErrors[f]);
      formRef.current?.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    if (limitReached) return;
    pendingDebate.set({ idea: cleanIdea(form.values) });
    setLaunching(true);
    // Let the card fold away, then go to the Debate Room.
    setTimeout(() => navigate('/debate'), reduced ? 0 : 260);
  }

  const preview = previewLine(form, lastField);
  const firstName = user?.name?.split(' ')[0];

  return (
    <div className={clsx('container', 'page', styles.page)}>
      <motion.header className={styles.head} variants={stagger(0.08)} initial="hidden" animate="show">
        <div>
          <motion.p variants={fadeUp} className="eyebrow">New debate</motion.p>
          <motion.h1 variants={fadeUp} className={styles.title}>
            {firstName ? `${firstName}, pitch your idea to the panel` : 'Pitch your idea to the panel'}
          </motion.h1>
          <motion.p variants={fadeUp} className={styles.sub}>
            Five short fields. Three AIs argue about it live, then Titan scores it out of 100.
          </motion.p>
        </div>
        {usage && (
          <motion.div variants={fadeUp} className={clsx(styles.usageChip, limitReached && styles.usageOut)}>
            <Zap size={15} aria-hidden="true" />
            {usage.mock ? (
              <span>Mock mode: practice debates are unlimited</span>
            ) : (
              <span>
                <b className="mono">{left}</b> of {usage.limit} debates left today
              </span>
            )}
          </motion.div>
        )}
      </motion.header>

      <div className={styles.grid}>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={launching ? { opacity: 0, y: -28, scale: 0.97 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: launching ? 0.26 : 0.45, ease: EASE_OUT }}
          style={{ transformOrigin: 'top center' }}
        >
          <Card className={styles.formCard} spotlight={false}>
            <form ref={formRef} onSubmit={submit} noValidate aria-describedby="privacy-line">
              <div className={styles.progress} aria-label={`${form.validCount} of ${form.fieldCount} fields ready`} role="img">
                <div className={styles.progressBars}>
                  {Array.from({ length: form.fieldCount }, (_, i) => (
                    <span key={i} className={styles.progressSeg}>
                      <motion.span
                        className={styles.progressFill}
                        initial={false}
                        animate={{ scaleX: i < form.validCount ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: EASE_OUT }}
                      />
                    </span>
                  ))}
                </div>
                <span className={styles.progressText}>
                  {form.validCount} of {form.fieldCount} ready
                </span>
              </div>

              <div className={styles.examples}>
                <span className={styles.examplesLabel}>
                  <Lightbulb size={14} aria-hidden="true" /> Try an example
                </span>
                <div className={styles.chips}>
                  {examples === null
                    ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} width={[190, 170, 210, 180, 160][i]} height={40} radius={999} />)
                    : examples.map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          className={clsx(styles.chip, activeExample === ex.id && styles.chipActive)}
                          onClick={() => fillExample(ex)}
                          aria-pressed={activeExample === ex.id}
                        >
                          {ex.title}
                        </button>
                      ))}
                </div>
              </div>

              <IdeaFields values={form.values} errors={form.errors} onChange={onChange} onBlur={form.touch} disabled={launching} />

              <p id="privacy-line" className={styles.privacy}>
                <ShieldCheck size={15} aria-hidden="true" />
                {PRIVACY_LINE}
              </p>

              {limitReached && (
                <p className={styles.limit} role="alert">
                  You have used today&apos;s {usage.limit} debates. The panel is back at {formatResetTime(usage.resetsAt)}.
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                block
                iconRight={Swords}
                loading={launching}
                disabled={limitReached}
                className={styles.submit}
              >
                Start the debate
              </Button>
            </form>
          </Card>
        </motion.div>

        <motion.aside
          className={styles.previewCol}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT }}
          aria-label="Panel preview"
        >
          <Card className={styles.preview} spotlight={false}>
            <p className="eyebrow">Preview</p>
            <div className={styles.table} aria-hidden="true">
              <div className={styles.tableTop}>
                <span className={styles.tableTitle}>{form.values.title.trim() || 'Your idea goes here'}</span>
              </div>
              {PANEL.map((key) => (
                <div key={key} className={clsx(styles.seat, styles[`seat_${key}`])}>
                  <AgentAvatar
                    agentKey={key}
                    size={key === 'judge' ? 46 : 52}
                    state={preview.agent === key ? 'thinking' : preview.agent ? 'idle' : 'active'}
                  />
                </div>
              ))}
            </div>

            <div className={styles.lineBox} aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={preview.text}
                  className={styles.line}
                  style={{ '--agent': preview.agent ? AGENTS[preview.agent].color : 'var(--muted)' }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  {preview.text}
                </motion.p>
              </AnimatePresence>
            </div>

            <ul className={styles.steps}>
              <li>
                <Swords size={16} aria-hidden="true" />
                <span><b>Round 1</b> opening statements, then <b>Round 2</b> rebuttals</span>
              </li>
              <li>
                <Gavel size={16} aria-hidden="true" />
                <span><b>Titan</b> scores it out of 100 with fixes that matter</span>
              </li>
              <li>
                <Clock size={16} aria-hidden="true" />
                <span>About a minute, on three different AI providers</span>
              </li>
            </ul>
          </Card>
        </motion.aside>
      </div>
    </div>
  );
}
