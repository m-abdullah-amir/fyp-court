import { motion } from 'framer-motion';
import { ClipboardCopy, Download, History as HistoryIcon, RotateCcw } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { buildSummary } from '../../lib/summary.js';
import styles from './VerdictActions.module.css';

/**
 * The buttons under a verdict: Improve and re-run, Copy summary, Download as PDF (window.print with
 * the print stylesheet) and View history. Used by the Debate Room and the saved-debate page.
 * Until `ready`, the row is invisible and inert (the live reveal is still playing).
 */
export default function VerdictActions({ idea, verdict, addedCount = 0, onRerun, ready = true, showHistory = true }) {
  const toast = useToast();

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(buildSummary(idea, verdict));
      toast.success('Summary copied', 'Paste it into a message or your proposal notes.');
    } catch {
      toast.error('Could not copy', 'Your browser blocked clipboard access.');
    }
  }

  return (
    <motion.div
      className={`${styles.actions} no-print`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 16 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      inert={!ready}
    >
      <Button iconLeft={RotateCcw} onClick={onRerun}>
        Improve and re-run{addedCount ? ` (${addedCount})` : ''}
      </Button>
      <Button variant="secondary" iconLeft={ClipboardCopy} onClick={copySummary}>Copy summary</Button>
      <Button variant="secondary" iconLeft={Download} onClick={() => window.print()}>Download as PDF</Button>
      {showHistory && <Button variant="ghost" iconLeft={HistoryIcon} to="/history">View history</Button>}
    </motion.div>
  );
}
