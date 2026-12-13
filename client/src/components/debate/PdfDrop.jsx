import { useEffect, useRef, useState } from 'react';
import { CircleAlert, FileCheck2, FileText, FileUp } from 'lucide-react';
import clsx from 'clsx';
import Button from '../ui/Button.jsx';
import Spinner from '../ui/Spinner.jsx';
import { PDF_RULES } from '../../lib/validators.js';
import styles from './PdfDrop.module.css';

function pagesLabel(doc) {
  if (!doc.pages) return 'Attached';
  if (doc.readPages && doc.readPages < doc.pages) return `${doc.pages} pages, the panel read the first ${doc.readPages}`;
  return doc.pages === 1 ? '1 page' : `${doc.pages} pages`;
}

/**
 * The project PDF: a drop zone (or a one-line row when `compact`), the file being read, or the
 * file the panel will read, with what it took from it. `upload` comes from useDocumentUpload.
 * The brief is plain text from the server, rendered as text (never as HTML).
 */
export default function PdfDrop({ id, document: doc, upload, onRemove, error, compact = false, autoFocus = false, noteId, disabled = false }) {
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const [over, setOver] = useState(false);

  // The button that had focus is replaced as the state changes (Choose -> Cancel -> Replace):
  // keep keyboard focus in the same place, unless the student is busy somewhere else.
  const stateKey = upload.reading ? 'reading' : doc ? `doc:${doc.name}` : upload.error ? 'error' : 'empty';
  const lastKey = useRef(stateKey);
  useEffect(() => {
    if (lastKey.current === stateKey) return;
    lastKey.current = stateKey;
    const wrap = wrapRef.current;
    const active = document.activeElement;
    // Lost focus lands on <body>, or on a dialog around us (the re-run modal keeps it inside).
    const lost = !active || active === document.body || active.contains(wrap);
    if (!lost && !wrap?.contains(active)) return;
    wrap?.querySelector('button')?.focus();
  }, [stateKey]);
  const choose = () => inputRef.current?.click();
  const shownError = upload.error ?? error;

  const drop = {
    onDragEnter: (e) => {
      if (disabled || !e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      setOver(true);
    },
    onDragOver: (e) => {
      if (disabled || !e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
    },
    onDrop: (e) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && !disabled) upload.start(file);
    },
  };

  let body;
  if (upload.reading) {
    body = (
      <div className={clsx(styles.card, styles.cardReading)}>
        <span className={styles.fileIcon} aria-hidden="true"><FileText size={22} /></span>
        <div className={styles.cardText}>
          <span className={styles.name}>{upload.name}</span>
          <span className={styles.meta}>
            <Spinner size={14} label="Reading your PDF" />
            The panel is reading it…
          </span>
        </div>
        <div className={styles.cardActions}>
          <Button variant="ghost" size="sm" onClick={upload.cancel}>Cancel</Button>
        </div>
        <span className={styles.scan} aria-hidden="true" />
      </div>
    );
  } else if (doc) {
    body = (
      <div className={clsx(styles.card, styles.cardDone)} {...drop}>
        <span className={styles.fileIcon} aria-hidden="true"><FileCheck2 size={22} /></span>
        <div className={styles.cardText}>
          <span className={styles.name}>{doc.name}</span>
          <span className={styles.meta}>{pagesLabel(doc)}. The panel will read it first.</span>
        </div>
        <div className={styles.cardActions}>
          <Button variant="ghost" size="sm" onClick={choose} disabled={disabled} id={id}>Replace</Button>
          <Button variant="ghost" size="sm" onClick={onRemove} disabled={disabled} aria-label={`Remove ${doc.name}`}>Remove</Button>
        </div>
        {doc.brief && (
          <details className={styles.brief}>
            <summary>What the panel took from it</summary>
            <p className={styles.briefText} tabIndex={0} aria-label="What the panel took from your PDF">{doc.brief}</p>
          </details>
        )}
      </div>
    );
  } else if (compact) {
    body = (
      <div className={clsx(styles.row, over && styles.over)} {...drop}>
        <span className={styles.rowIcon} aria-hidden="true"><FileUp size={20} /></span>
        <span className={styles.rowText}>No PDF attached. A proposal PDF gives the panel the full picture.</span>
        <Button variant="secondary" size="sm" onClick={choose} disabled={disabled} id={id} aria-describedby={noteId}>
          Upload a PDF
        </Button>
      </div>
    );
  } else {
    body = (
      <div className={clsx(styles.zone, over && styles.over)} {...drop}>
        <span className={styles.zoneIcon} aria-hidden="true"><FileUp size={28} strokeWidth={1.75} /></span>
        <div className={styles.zoneText}>
          <p className={styles.zoneTitle}>Upload your project PDF</p>
          <p className={styles.zoneSub}>Your proposal or synopsis. Drop it here, or</p>
        </div>
        <Button variant="secondary" onClick={choose} disabled={disabled} id={id} autoFocus={autoFocus} aria-describedby={noteId}>
          Choose a PDF
        </Button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={clsx(styles.wrap, compact && styles.compact)}>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // picking the same file again still counts
          if (file) upload.start(file);
        }}
      />
      {body}
      {shownError && !upload.reading && (
        <p className={styles.error} role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          {shownError}
        </p>
      )}
    </div>
  );
}

/** The small print under the drop zone. */
export function PdfNote({ id, className }) {
  return (
    <p id={id} className={clsx(styles.note, className)}>
      <b>PDF preferred:</b> the panel reads your whole proposal. Up to {PDF_RULES.maxMb} MB, with selectable text (not a scan).
      Only a summary of its text is kept, never the file.
    </p>
  );
}
