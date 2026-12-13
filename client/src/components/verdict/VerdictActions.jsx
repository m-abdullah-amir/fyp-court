import { m } from 'framer-motion';
import { ClipboardCopy, Download, History as HistoryIcon, RotateCcw } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { buildSummary } from '../../lib/summary.js';
import styles from './VerdictActions.module.css';

/**
 * The buttons under a verdict: Improve and re-run, Copy summary, Download PDF (window.print with
 * the print stylesheet) and History. Used by the Debate Room and the saved-debate page.
 * Until `ready`, the row is invisible and inert (the verdict is still being stamped).
 */
export default function VerdictActions({ idea, verdict, checkedCount = 0, onRerun, ready = true, showHistory = true }) {
  const toast = useToast();

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(buildSummary(idea, verdict));
      toast.success('Summary copied', 'Paste it into a message or your proposal notes.');
    } catch {
      toast.error('Could not copy the summary', 'Your browser blocked the clipboard. Use Download PDF instead.');
    }
  }

  return (
    <m.div
      className={`${styles.actions} no-print`}
      initial={false}
      animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 12 }}
      transition={{ duration: 0.4 }}
      inert={!ready}
    >
      {onRerun && (
        <Button iconLeft={RotateCcw} onClick={onRerun}>
          Improve and re-run{checkedCount ? ` (${checkedCount})` : ''}
        </Button>
      )}
      <Button variant="secondary" iconLeft={ClipboardCopy} onClick={copySummary}>Copy summary</Button>
      <Button variant="secondary" iconLeft={Download} onClick={() => window.print()}>Download PDF</Button>
      {showHistory && <Button variant="ghost" iconLeft={HistoryIcon} to="/history">History</Button>}
    </m.div>
  );
}
