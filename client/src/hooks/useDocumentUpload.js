import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadDocument } from '../lib/api.js';
import { checkPdfFile } from '../lib/validators.js';

/** What went wrong with an upload, in words the student can act on. */
function messageFor(err) {
  switch (err?.code) {
    case 'NETWORK_ERROR':
      return "Can't reach the panel to send your PDF. Check your connection and try again.";
    case 'UNAUTHORIZED':
      return 'Your session has expired. Log in again, then upload your PDF.';
    default:
      // The server's own messages are written for students (NOT_A_PDF, PDF_NO_TEXT, PDF_LOCKED, ...).
      return err?.message || 'Your PDF could not be read. Try again, or describe your project instead.';
  }
}

/**
 * Sends a project PDF to be read, and reports how it went:
 *   status  idle | reading | error
 *   name    the file being read (while reading)
 *   error   what went wrong (status error)
 * `onRead(document)` receives { name, pages, readPages, chars, brief, summarized } when it is done.
 * Starting a new upload, or cancel(), drops the one in flight.
 */
export function useDocumentUpload(onRead) {
  const [state, setState] = useState({ status: 'idle', name: '', error: null });
  const controller = useRef(null);
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  });
  useEffect(() => () => controller.current?.abort(), []);

  const start = useCallback(async (file) => {
    controller.current?.abort();
    const problem = checkPdfFile(file);
    if (problem) {
      setState({ status: 'error', name: file?.name ?? '', error: problem });
      return;
    }
    const mine = new AbortController();
    controller.current = mine;
    setState({ status: 'reading', name: file.name, error: null });
    try {
      const document = await uploadDocument(file, { signal: mine.signal });
      if (mine.signal.aborted) return;
      controller.current = null;
      setState({ status: 'idle', name: '', error: null });
      onReadRef.current?.(document);
    } catch (err) {
      if (err?.name === 'AbortError' || mine.signal.aborted) return;
      controller.current = null;
      setState({ status: 'error', name: file.name, error: messageFor(err) });
    }
  }, []);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState({ status: 'idle', name: '', error: null });
  }, []);

  return { ...state, reading: state.status === 'reading', start, cancel };
}
