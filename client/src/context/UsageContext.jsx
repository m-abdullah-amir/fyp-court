import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';

const UsageContext = createContext(null);

/** Today's debate allowance: { usedToday, limit, resetsAt } shared by the top bar and New Debate page. */
export function UsageProvider({ children }) {
  const { status } = useAuth();
  const [usage, setUsage] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setUsage(await api('/usage'));
    } catch {
      /* the chip simply stays hidden if this fails */
    }
  }, []);

  useEffect(() => {
    if (status === 'authed') refresh();
    else setUsage(null);
  }, [status, refresh]);

  const value = useMemo(() => {
    const left = usage ? Math.max(0, usage.limit - usage.usedToday) : null;
    // Mock debates use no AI quota, so the limit never blocks them (the server agrees).
    return { usage, left, limitReached: usage ? left === 0 && !usage.mock : false, refresh };
  }, [usage, refresh]);

  return <UsageContext.Provider value={value}>{children}</UsageContext.Provider>;
}

export function useUsage() {
  const ctx = useContext(UsageContext);
  if (!ctx) throw new Error('useUsage must be used inside <UsageProvider>');
  return ctx;
}
