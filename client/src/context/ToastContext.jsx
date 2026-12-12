import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import ToastViewport from '../components/ui/Toast.jsx';

const ToastContext = createContext(null);
const AUTO_DISMISS_MS = 4000;

/** Toast stack: toast.success / toast.error / toast.info(title, message?). Auto-dismiss after 4 s. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const push = useCallback((type, title, message) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, type, title, message }]);
    timers.current.set(id, setTimeout(() => dismiss(id), AUTO_DISMISS_MS));
    return id;
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (title, message) => push('success', title, message),
    error: (title, message) => push('error', title, message),
    info: (title, message) => push('info', title, message),
    dismiss,
  }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
