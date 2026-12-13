import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { CircleAlert, Search, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { STATUS_LABELS, formatDate, formatRelative, scoreBand } from '../lib/format.js';
import { EASE_SMALL } from '../lib/motion.js';
import styles from './History.module.css';

const PAGE_SIZE = 12;
const STATUSES = [
  { value: 'all', label: 'All debates' },
  { value: 'completed', label: 'Completed' },
  { value: 'running', label: 'Running' },
  { value: 'interrupted', label: 'Interrupted' },
  { value: 'failed', label: 'Failed' },
];
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'score', label: 'Highest score' },
];

// The saved-debate page loads as its own chunk: start fetching it when a row is pointed at.
const preloadDetail = () => import('./DebateDetail.jsx').catch(() => {});

/**
 * History (Courtyard 6.6): a register of past debates, not cards. Each row: a large score (or the
 * word Failed / Interrupted / Running), the title, Titan's label and the date. Search, filter,
 * sort, delete with confirmation, and "Show more" pages through the list.
 */
export default function History() {
  useDocumentTitle('History');
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const q = useDebounce(query.trim(), 300);
  const [items, setItems] = useState(null); // null = first load
  const [cursor, setCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [reload, setReload] = useState(0);
  const requestRef = useRef(0);

  const params = useCallback(
    (after) => {
      const p = new URLSearchParams({ sort, status, limit: String(PAGE_SIZE) });
      if (q) p.set('q', q.slice(0, 100));
      if (after) p.set('cursor', after);
      return p.toString();
    },
    [q, sort, status],
  );

  useEffect(() => {
    const id = ++requestRef.current;
    const controller = new AbortController();
    setError(null);
    api(`/debates?${params()}`, { signal: controller.signal })
      .then((res) => {
        if (id !== requestRef.current) return;
        setItems(res.items);
        setCursor(res.nextCursor);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || id !== requestRef.current) return;
        setError(err);
        setItems([]);
        setCursor(null);
      });
    return () => controller.abort();
  }, [params, reload]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api(`/debates?${params(cursor)}`);
      setItems((prev) => [...prev, ...res.items.filter((it) => !prev.some((p) => p.id === it.id))]);
      setCursor(res.nextCursor);
    } catch (err) {
      toast.error('Could not load more debates', err.code === 'NETWORK_ERROR' ? 'Check your connection and try again.' : 'Please try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/debates/${toDelete.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== toDelete.id));
      toast.success('Debate deleted', 'It is gone from your history. Your daily allowance is unchanged.');
      setToDelete(null);
    } catch (err) {
      if (err.status === 404) {
        setItems((prev) => prev.filter((it) => it.id !== toDelete.id));
        setToDelete(null);
      } else if (err.code === 'DEBATE_RUNNING') {
        toast.error('This debate is still running', 'Let it finish or stop it in the debate room, then delete it.');
      } else {
        toast.error('Could not delete the debate', 'Check your connection and try again.');
      }
    } finally {
      setDeleting(false);
    }
  }

  const filtered = Boolean(q) || status !== 'all';
  const loading = items === null;

  return (
    <div className={clsx('container', styles.page)}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>Your debates</h1>
          <p className={styles.lede}>Every verdict Titan has given you.</p>
        </div>
        <Button to="/new">New debate</Button>
      </header>

      <div className={styles.controls} role="search">
        <label className={styles.search}>
          <span className="sr-only">Search by title</span>
          <Search size={18} aria-hidden="true" className={styles.searchIcon} />
          <input
            type="search"
            value={query}
            maxLength={100}
            placeholder="Search by title"
            onChange={(e) => setQuery(e.target.value)}
            className={styles.searchInput}
          />
          {query && (
            <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Clear the search">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </label>
        <label className={styles.selectWrap}>
          <span className={styles.selectLabel}>Show</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={styles.select}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <label className={styles.selectWrap}>
          <span className={styles.selectLabel}>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={styles.select}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          <CircleAlert size={20} aria-hidden="true" />
          <p>
            <b>Your history did not load.</b>{' '}
            {error.code === 'NETWORK_ERROR' ? 'Check your connection, then try again.' : 'Please try again.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => setReload((n) => n + 1)}>Try again</Button>
        </div>
      )}

      {loading ? (
        <ol className={styles.register} aria-label="Loading your debates" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className={styles.skeletonRow}>
              <Skeleton width={64} height={44} />
              <span className={styles.skeletonText}>
                <Skeleton width={`${[62, 48, 70, 55, 40][i]}%`} height={22} />
                <Skeleton width="30%" height={14} />
              </span>
            </li>
          ))}
        </ol>
      ) : items.length === 0 ? (
        error ? null : filtered ? (
          <EmptyState
            door="empty"
            title="Nothing matches"
            text={q ? `No debate title contains "${q}".` : 'No debates with that status.'}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setStatus('all');
                }}
              >
                Show all debates
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No debates yet."
            text="Your first one takes about two minutes."
            action={<Button to="/new">Start your first debate</Button>}
          />
        )
      ) : (
        <ol className={styles.register} aria-label="Past debates">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <Row key={item.id} item={item} onDelete={() => setToDelete(item)} />
            ))}
          </AnimatePresence>
        </ol>
      )}

      {cursor && !loading && (
        <div className={styles.more}>
          <Button variant="secondary" loading={loadingMore} onClick={loadMore}>Show more</Button>
        </div>
      )}

      <Modal
        open={Boolean(toDelete)}
        onClose={() => !deleting && setToDelete(null)}
        size="sm"
        tone="danger"
        icon={Trash2}
        title="Delete this debate?"
        description={toDelete ? `"${toDelete.title}" and its verdict are removed for good. Your daily allowance does not change.` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)} disabled={deleting}>Keep it</Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button>
          </>
        }
      />
    </div>
  );
}

function Row({ item, onDelete }) {
  const done = item.status === 'completed' && item.totalScore != null;
  const band = done ? scoreBand(item.totalScore) : null;
  const to = `/debates/${item.id}`;
  // The saved-debate page shows these at once while it loads the rest.
  const state = { score: item.totalScore, title: item.title, label: item.fypLabel };

  return (
    <m.li
      layout
      className={styles.row}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.25, ease: EASE_SMALL }}
    >
      <Link to={to} state={state} className={styles.rowLink} onPointerEnter={preloadDetail} onFocus={preloadDetail}>
        {done ? (
          <span className={clsx(styles.score, styles[`band_${band}`])}>
            {item.totalScore}
            <span className="sr-only"> out of 100,</span>
          </span>
        ) : (
          <span className={clsx(styles.word, item.status === 'running' && styles.wordRunning)}>
            {STATUS_LABELS[item.status] ?? item.status}
            <span className="sr-only">,</span>
          </span>
        )}
        <span className={styles.main}>
          <span className={styles.rowTitle}>{item.title}</span>
          <span className={styles.meta}>
            {done && <span className={styles.label}>{item.fypLabel}</span>}
            <span>{item.domain}</span>
            {item.parentDebateId && <span>Re-run</span>}
            <time dateTime={item.createdAt} title={formatDate(item.createdAt)}>{formatRelative(item.createdAt)}</time>
          </span>
        </span>
      </Link>
      <button type="button" className={styles.delete} onClick={onDelete} aria-label={`Delete "${item.title}"`}>
        <Trash2 size={18} aria-hidden="true" />
      </button>
    </m.li>
  );
}
