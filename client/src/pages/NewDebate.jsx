import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CircleAlert, CornerDownLeft } from 'lucide-react';
import clsx from 'clsx';
import Button from '../components/ui/Button.jsx';
import Motes from '../components/courtyard/Motes.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import FieldMessage from '../components/ui/FieldMessage.jsx';
import IdeaFields from '../components/debate/IdeaFields.jsx';
import PdfDrop, { PdfNote } from '../components/debate/PdfDrop.jsx';
import { EMPTY_IDEA, useIdeaForm } from '../hooks/useIdeaForm.js';
import { useDocumentUpload } from '../hooks/useDocumentUpload.js';
import { useReducedMotion } from '../hooks/useReducedMotion.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useUsage } from '../context/UsageContext.jsx';
import { api } from '../lib/api.js';
import { DOMAINS, IDEA_RULES, NOT_DECIDED, cleanIdea, validateIdeaField } from '../lib/validators.js';
import { enterDebate, preloadDoor } from '../lib/door.js';
import { formatResetTime } from '../lib/format.js';
import { AGENTS } from '../lib/agents.js';
import { PRIVACY_LINE } from '../lib/site.js';
import { EASE_SMALL, LIGHT, QUESTION } from '../lib/motion.js';
import styles from './NewDebate.module.css';

const DRAFT_KEY = 'fyp.draft';
const FILL_FIELDS = ['title', 'problem', 'targetUsers', 'techStack'];

/** One question per screen. Each is asked by the panelist who cares most about it. */
const STEPS = [
  {
    field: 'title',
    agent: 'advocate',
    question: 'What is your project called?',
    hint: 'A short, clear title. You can change it on the last screen.',
    placeholder: 'e.g. Smart campus attendance',
  },
  {
    // The project PDF comes first (the panel reads all of it); writing it out is the fallback.
    field: 'problem',
    agent: 'skeptic',
    question: 'Can you explain the project?',
    hint: 'Upload your proposal if you have one. If not, describe the problem it solves.',
    placeholder: 'Manual attendance wastes ten minutes of every lecture and is easy to fake...',
  },
  {
    field: 'targetUsers',
    agent: 'advocate',
    question: 'Who will use it?',
    hint: 'Name real people, like "university teachers and students", not "everyone".',
    placeholder: 'University teachers and students',
  },
  {
    field: 'techStack',
    agent: 'engineer',
    question: 'Which technologies will you use?',
    hint: 'Optional. Most teams haven\u2019t chosen yet at this stage, and Jude can suggest a stack.',
    placeholder: 'React, Node.js, Python, OpenCV, PostgreSQL',
    optional: true,
  },
  {
    field: 'domain',
    agent: 'judge',
    question: 'Which area does it belong to?',
    hint: 'Titan files every idea under one domain.',
  },
];
const REVIEW = STEPS.length;

function loadDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}');
    return { ...EMPTY_IDEA, ...saved };
  } catch {
    return EMPTY_IDEA;
  }
}

/** Open on the first question that still needs an answer (a title from the landing page counts). */
function firstOpenStep(values) {
  const i = STEPS.findIndex((s) => validateIdeaField(s.field, values[s.field], values));
  return i === -1 ? REVIEW : i;
}

const slide = {
  enter: (dir) => ({ opacity: 0, y: dir * QUESTION.offsetPx }),
  center: { opacity: 1, y: 0 },
  exit: (dir) => ({ opacity: 0, y: -dir * QUESTION.offsetPx }),
};

export default function NewDebate() {
  useDocumentTitle('New debate');
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const touch = useMediaQuery('(pointer: coarse)');
  const { usage, left, limitReached, refresh: refreshUsage } = useUsage();
  const form = useIdeaForm(loadDraft());
  const [step, setStep] = useState(() => firstOpenStep(form.values));
  const [dir, setDir] = useState(1);
  const [examples, setExamples] = useState(null); // null = loading
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState(null);
  const fillFrame = useRef(0);
  const startRef = useRef(null);
  // The PDF upload lives here, not in the question, so it keeps going if the student moves on.
  const upload = useDocumentUpload((doc) => {
    onChange('document', doc);
    form.setServerErrors(({ problem: _fixed, ...rest }) => rest); // a PDF answers "describe the problem"
  });

  // The door's code is its own chunk; fetch it while the student fills in the form.
  useEffect(() => {
    preloadDoor().catch(() => {});
  }, []);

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
    setLaunchError(null);
  }

  function removeDocument() {
    upload.cancel();
    onChange('document', null);
  }

  function go(to) {
    setDir(to > step ? 1 : -1);
    setStep(to);
  }

  /** Next: check this one answer first. (A PDF still being read counts: it lands when it's done.) */
  function next() {
    const { field } = STEPS[step];
    const reading = field === 'problem' && upload.reading;
    if (!reading && validateIdeaField(field, form.values[field], form.values)) {
      form.touch(field);
      document.getElementById(`ask-${field}`)?.focus();
      return;
    }
    go(step + 1);
  }

  /** "Try an example": fills every field, jumps to the review and types the answers in. */
  function fillExample(example) {
    cancelAnimationFrame(fillFrame.current);
    setLaunchError(null);
    upload.cancel();
    const target = { title: example.title, problem: example.problem, targetUsers: example.targetUsers, techStack: example.techStack, domain: example.domain, document: null };
    form.reset({ ...EMPTY_IDEA, domain: target.domain });
    go(REVIEW);
    if (reduced) {
      form.setValues(target);
      return;
    }
    const STAGGER = 110;
    const DURATION = 520;
    const DELAY = 260; // the review screen arrives first
    const total = DELAY + (FILL_FIELDS.length - 1) * STAGGER + DURATION;
    const startAt = performance.now();
    const ease = (p) => 1 - (1 - p) ** 3;
    const tick = (now) => {
      const t = now - startAt;
      const nextValues = { domain: target.domain, document: null };
      FILL_FIELDS.forEach((f, i) => {
        const p = Math.min(1, Math.max(0, (t - DELAY - i * STAGGER) / DURATION));
        nextValues[f] = target[f].slice(0, Math.round(target[f].length * ease(p)));
      });
      form.setValues(nextValues);
      if (t < total) fillFrame.current = requestAnimationFrame(tick);
      else form.setValues(target);
    };
    fillFrame.current = requestAnimationFrame(tick);
  }

  async function startDebate(e) {
    e.preventDefault();
    if (launching || upload.reading) return;
    if (!form.attemptSubmit()) {
      const first = STEPS.find((s) => form.allErrors[s.field])?.field;
      document.getElementById(`idea-${first}`)?.focus();
      return;
    }
    if (limitReached) return;
    cancelAnimationFrame(fillFrame.current);
    setLaunchError(null);
    setLaunching(true);
    try {
      await enterDebate({ idea: cleanIdea(form.values), from: startRef.current, navigate, reduced });
    } catch (err) {
      setLaunching(false);
      if (err?.name === 'AbortError') return;
      if (err.code === 'VALIDATION_ERROR' && err.fields) form.setServerErrors(err.fields);
      if (err.code === 'DAILY_LIMIT') refreshUsage();
      setLaunchError(err);
    }
  }

  const current = STEPS[step];

  return (
    <div className={clsx('container', styles.page)}>
      <div className={styles.progressRow}>
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={STEPS.length}
          aria-valuenow={Math.min(step, STEPS.length)}
        >
          <m.span
            className={styles.progressFill}
            initial={false}
            animate={{ scaleX: Math.min(step, STEPS.length) / STEPS.length }}
            transition={{ duration: 0.5, ease: EASE_SMALL }}
          />
        </div>
        <p className={styles.stepCount}>
          {step < REVIEW ? `Question ${step + 1} of ${STEPS.length}` : 'Review'}
        </p>
      </div>

      <div className={styles.layout}>
        <Doorway agentKey={step < REVIEW ? current.agent : 'judge'} review={step === REVIEW} />

        <div className={styles.stage}>
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <m.div
              key={step}
              custom={dir}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: QUESTION.duration, ease: EASE_SMALL }}
            >
              {current?.field === 'problem' ? (
                <ExplainStep
                  step={current}
                  value={form.values.problem}
                  error={form.errors.problem}
                  document={form.values.document}
                  documentError={form.errors.document}
                  upload={upload}
                  onRemoveDocument={removeDocument}
                  onChange={(v) => onChange('problem', v)}
                  onBlur={() => form.touch('problem')}
                  onNext={next}
                  onBack={() => go(step - 1)}
                  touch={touch}
                />
              ) : step < REVIEW ? (
                <QuestionStep
                  step={current}
                  index={step}
                  value={form.values[current.field]}
                  error={form.errors[current.field]}
                  onChange={(v) => onChange(current.field, v)}
                  onBlur={() => form.touch(current.field)}
                  onNext={next}
                  onUndecided={() => {
                    onChange(current.field, '');
                    go(step + 1);
                  }}
                  onBack={step > 0 ? () => go(step - 1) : null}
                  touch={touch}
                  examples={step === 0 ? examples : undefined}
                  onExample={fillExample}
                />
              ) : (
                <Review
                  form={form}
                  onChange={onChange}
                  upload={upload}
                  onRemoveDocument={removeDocument}
                  onBack={() => go(REVIEW - 1)}
                  onSubmit={startDebate}
                  startRef={startRef}
                  launching={launching}
                  launchError={launchError}
                  usage={usage}
                  left={left}
                  limitReached={limitReached}
                  examples={examples}
                  onExample={fillExample}
                />
              )}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/**
 * The doorway of the panelist asking the question; its room colour changes with each question.
 * When a new panelist takes over, their lamp catches (a short flicker) and their initial rises.
 */
function Doorway({ agentKey, review }) {
  const agent = AGENTS[agentKey];
  const reduced = useReducedMotion();
  // Has the asker changed since the page opened? (No flicker on the first question.)
  const [seen, setSeen] = useState({ key: agentKey, changed: false });
  if (seen.key !== agentKey) setSeen({ key: agentKey, changed: true });
  return (
    <div
      className={styles.doorway}
      style={{ '--room': `var(--room-${agentKey})`, '--name': agent.nameColor }}
      aria-hidden="true"
    >
      <span className={styles.doorGlow} />
      <span className={styles.door}>
        {!reduced && seen.changed && (
          <m.span
            key={`flicker-${agentKey}`}
            className={styles.doorFlicker}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.9, 0.15, 0.7, 0] }}
            transition={{ duration: LIGHT.lampCatch, times: [0, 0.12, 0.24, 0.4, 1] }}
          />
        )}
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={agentKey}
            className={styles.doorInitial}
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.26, ease: EASE_SMALL }}
          >
            {agent.initial}
          </m.span>
        </AnimatePresence>
      </span>
      <span className={styles.doorSpill} />
      <Motes count={9} rise={130} className={styles.doorMotes} />
      <p className={styles.doorCaption}>{review ? 'Titan will chair the debate' : `${agent.name} asks`}</p>
    </div>
  );
}

function QuestionStep({ step, index, value, error, onChange, onBlur, onNext, onUndecided, onBack, touch, examples, onExample }) {
  const hintId = useId();
  const msgId = useId();
  const agent = AGENTS[step.agent];
  const id = `ask-${step.field}`;
  const rule = IDEA_RULES[step.field];
  const isProblem = step.field === 'problem';
  const isDomain = step.field === 'domain';

  function onSubmit(e) {
    e.preventDefault();
    onNext();
  }

  /** The problem box: Enter moves on and Shift+Enter adds a line. On touch, Enter adds a line (use Next). */
  function onProblemKey(e) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || touch) return;
    e.preventDefault();
    onNext();
  }

  const describedBy = `${hintId} ${error ? msgId : ''}`.trim();

  return (
    <form className={styles.question} onSubmit={onSubmit} noValidate>
      <p className={styles.asker} style={{ '--name': agent.nameColor }}>
        <span className={styles.askerArch} aria-hidden="true" style={{ '--room': `var(--room-${step.agent})` }} />
        {agent.name} asks
      </p>

      {isDomain ? (
        <>
          <h1 id={`${id}-label`} className={styles.q}>{step.question}</h1>
          <p id={hintId} className={styles.hint}>{step.hint}</p>
          <div className={styles.choices} role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={describedBy}>
            {DOMAINS.map((d, i) => {
              const focusHere = value ? value === d : i === 0;
              return (
                <label key={d} className={clsx(styles.choice, value === d && styles.choiceOn)}>
                  <input
                    type="radio"
                    name="domain"
                    value={d}
                    checked={value === d}
                    onChange={() => onChange(d)}
                    autoFocus={focusHere}
                    id={focusHere ? id : undefined}
                    className={styles.radio}
                  />
                  <span className={styles.choiceText}>{d}</span>
                  <Check size={18} className={styles.choiceCheck} aria-hidden="true" />
                </label>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <h1 className={styles.q}>
            <label htmlFor={id}>{step.question}</label>
          </h1>
          <p id={hintId} className={styles.hint}>{step.hint}</p>
          {isProblem ? (
            <textarea
              id={id}
              className={clsx(styles.answer, styles.answerArea, error && styles.answerBad)}
              value={value}
              rows={5}
              placeholder={step.placeholder}
              maxLength={rule.max + 50}
              onChange={(e) => onChange(e.target.value)}
              onBlur={onBlur}
              onKeyDown={onProblemKey}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              autoFocus
            />
          ) : (
            <input
              id={id}
              className={clsx(styles.answer, error && styles.answerBad)}
              value={value}
              placeholder={step.placeholder}
              maxLength={rule.max + 20}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(e) => onChange(e.target.value)}
              onBlur={onBlur}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              autoFocus
            />
          )}
        </>
      )}

      <FieldMessage
        id={msgId}
        error={error}
        counter={
          isProblem ? (
            <span className={clsx(styles.counter, value.length > rule.max && styles.counterOver)}>
              {value.length} / {rule.max}
            </span>
          ) : null
        }
      />

      {step.optional && (
        <button type="button" className={styles.undecided} onClick={onUndecided}>
          <span className={styles.undecidedText}>
            <span className={styles.undecidedTitle}>{NOT_DECIDED}</span>
            <span className={styles.undecidedSub}>Skip this. Jude will suggest a stack in the debate.</span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      )}

      <div className={styles.actions}>
        {onBack && (
          <Button variant="ghost" iconLeft={ArrowLeft} onClick={onBack}>
            Back
          </Button>
        )}
        <Button type="submit" iconRight={ArrowRight}>
          {index === STEPS.length - 1 ? 'Review' : 'Next'}
        </Button>
        {!touch && (
          <span className={styles.enterHint}>
            or press Enter <CornerDownLeft size={16} aria-hidden="true" />
            {isProblem && <span>(Shift+Enter for a new line)</span>}
          </span>
        )}
      </div>

      {examples !== undefined && <Examples examples={examples} onExample={onExample} label="No idea yet? Try an example:" />}
    </form>
  );
}

/**
 * Fox's question: the project PDF first (the panel reads all of it), then, for students without
 * one, the problem in their own words. With a PDF attached the text box becomes an optional note.
 */
function ExplainStep({ step, value, error: fieldError, document: doc, documentError, upload, onRemoveDocument, onChange, onBlur, onNext, onBack, touch }) {
  const error = upload.reading ? undefined : fieldError; // a PDF on its way answers the question
  const hintId = useId();
  const noteId = useId();
  const msgId = useId();
  const fieldHintId = useId();
  const agent = AGENTS[step.agent];
  const rule = IDEA_RULES.problem;
  const id = `ask-${step.field}`;

  function onSubmit(e) {
    e.preventDefault();
    onNext();
  }

  function onKey(e) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || touch) return;
    e.preventDefault();
    onNext();
  }

  return (
    <form className={styles.question} onSubmit={onSubmit} noValidate aria-labelledby={`${id}-q`} aria-describedby={hintId}>
      <p className={styles.asker} style={{ '--name': agent.nameColor }}>
        <span className={styles.askerArch} aria-hidden="true" style={{ '--room': `var(--room-${step.agent})` }} />
        {agent.name} asks
      </p>
      <h1 id={`${id}-q`} className={styles.q}>{step.question}</h1>
      <p id={hintId} className={styles.hint}>{step.hint}</p>

      <div className={styles.pdfBlock}>
        <PdfDrop
          id="ask-document"
          document={doc}
          upload={upload}
          onRemove={onRemoveDocument}
          error={documentError}
          autoFocus={!doc && !upload.reading}
          noteId={noteId}
        />
        {!doc && <PdfNote id={noteId} />}
      </div>

      <p className={styles.orRule} aria-hidden="true"><span>{doc ? 'and if you like' : 'no PDF?'}</span></p>

      <label htmlFor={id} className={styles.subLabel}>
        {doc ? 'Add a note for the panel' : 'Describe the problem it solves'}
        {doc && <span className={styles.subLabelHint}> (optional)</span>}
      </label>
      <p id={fieldHintId} className={styles.subHint}>
        {doc ? 'Anything the PDF leaves out, or what you want the panel to focus on.' : 'Who has the problem, how often, and what it costs them.'}
      </p>
      <textarea
        id={id}
        className={clsx(styles.answer, styles.answerArea, styles.answerUnder, doc && styles.answerNote, error && styles.answerBad)}
        value={value}
        rows={doc ? 3 : 5}
        placeholder={doc ? 'e.g. We are most unsure about the data we can get from hospitals.' : step.placeholder}
        maxLength={rule.max + 50}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        onKeyDown={onKey}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${fieldHintId} ${error ? msgId : ''}`.trim()}
        autoFocus={Boolean(doc)}
      />
      <FieldMessage
        id={msgId}
        error={error}
        counter={
          <span className={clsx(styles.counter, value.length > rule.max && styles.counterOver)}>
            {value.length} / {rule.max}
          </span>
        }
      />

      <div className={styles.actions}>
        <Button variant="ghost" iconLeft={ArrowLeft} onClick={onBack}>
          Back
        </Button>
        <Button type="submit" iconRight={ArrowRight}>
          Next
        </Button>
        {!touch && (
          <span className={styles.enterHint}>
            or press Enter in the text box <CornerDownLeft size={16} aria-hidden="true" />
          </span>
        )}
      </div>
    </form>
  );
}

function Examples({ examples, onExample, label }) {
  return (
    <div className={styles.examples}>
      <p className={styles.examplesLabel}>{label}</p>
      <ul className={styles.exampleList}>
        {examples === null
          ? Array.from({ length: 4 }, (_, i) => (
              <li key={i}><Skeleton width={[170, 150, 190, 140][i]} height={20} /></li>
            ))
          : examples.map((ex) => (
              <li key={ex.id}>
                <button type="button" className={styles.example} onClick={() => onExample(ex)}>
                  {ex.title}
                </button>
              </li>
            ))}
      </ul>
    </div>
  );
}

/** Every answer, editable, then the door. */
function Review({ form, onChange, upload, onRemoveDocument, onBack, onSubmit, startRef, launching, launchError, usage, left, limitReached, examples, onExample }) {
  const headingRef = useRef(null);
  const errorRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  // A failed start can come from Enter in a field near the top: bring the message into view.
  useEffect(() => {
    if (launchError) errorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [launchError]);

  return (
    <form className={styles.review} onSubmit={onSubmit} noValidate aria-describedby="privacy-line">
      <p className={styles.asker} style={{ '--name': AGENTS.judge.nameColor }}>
        <span className={styles.askerArch} aria-hidden="true" style={{ '--room': 'var(--room-judge)' }} />
        Ready when you are
      </p>
      <h1 ref={headingRef} tabIndex={-1} className={styles.q}>Check your idea</h1>
      <p className={styles.hint}>Change anything you like. The debate takes about two minutes.</p>

      <IdeaFields
        values={form.values}
        errors={form.errors}
        onChange={onChange}
        onBlur={form.touch}
        disabled={launching}
        upload={upload}
        onRemoveDocument={onRemoveDocument}
      />

      <div className={styles.launch}>
        {usage && (
          <p className={clsx(styles.allowance, limitReached && styles.allowanceOut)}>
            <span className={styles.lamps} aria-hidden="true">
              {Array.from({ length: usage.limit }, (_, i) => <i key={i} data-on={usage.mock || i < left ? '' : undefined} />)}
            </span>
            {usage.mock
              ? 'Practice mode: mock debates do not use your daily allowance.'
              : `${left} of ${usage.limit} debates left today.`}
          </p>
        )}

        <p id="privacy-line" className={styles.privacy}>{PRIVACY_LINE}</p>

        <AnimatePresence initial={false}>
          {launchError && (
            <m.div
              key="error"
              ref={errorRef}
              className={styles.launchError}
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <CircleAlert size={20} aria-hidden="true" />
              <LaunchErrorText error={launchError} />
            </m.div>
          )}
        </AnimatePresence>

        {upload.reading && (
          <p className={styles.limit} role="status">The panel is still reading your PDF. Start opens when it&apos;s done.</p>
        )}

        {limitReached && !launchError && (
          <p className={styles.limit} role="status">
            You have used today&apos;s {usage.limit} debates. The panel is back at {formatResetTime(usage.resetsAt)}.
          </p>
        )}

        <div className={styles.actions}>
          <Button variant="ghost" iconLeft={ArrowLeft} onClick={onBack} disabled={launching}>
            Back
          </Button>
          <Button ref={startRef} type="submit" size="lg" disabled={limitReached || upload.reading} loading={launching}>
            Start the debate
          </Button>
        </div>
      </div>

      <Examples examples={examples} onExample={onExample} label="Or start from an example:" />
    </form>
  );
}

/** What happened, and what to do next. */
function LaunchErrorText({ error }) {
  switch (error.code) {
    case 'DAILY_LIMIT':
      return (
        <p>
          <b>That&apos;s all for today.</b> {error.message} The panel is back at {formatResetTime(error.resetsAt)}.
        </p>
      );
    case 'DEBATE_RUNNING':
      return (
        <p>
          <b>Another debate is still running.</b> Let it finish, or stop it in the other tab, then start this one.
        </p>
      );
    case 'VALIDATION_ERROR':
      return (
        <p>
          <b>Some answers need a fix.</b> They are marked above.
        </p>
      );
    case 'NETWORK_ERROR':
      return (
        <p>
          <b>Can&apos;t reach the panel.</b> Check your connection and press Start again.
        </p>
      );
    default:
      return (
        <p>
          <b>The debate did not start.</b> {error.message || 'Something went wrong.'} Press Start to try again.
        </p>
      );
  }
}
