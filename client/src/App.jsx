import { lazy, Suspense, useRef } from 'react';
import { LazyMotion, MotionConfig } from 'framer-motion';
import AppRoutes from './routes.jsx';
import { useDoor } from './lib/door.js';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { UsageProvider } from './context/UsageContext.jsx';
import { usePageVisibility } from './hooks/usePageVisibility.js';

export default function App() {
  usePageVisibility();

  return (
    // reducedMotion="user": Framer Motion skips transform animations when the OS asks for less motion.
    <MotionConfig reducedMotion="user">
      {/* Animation features arrive in their own chunk; `strict` makes any stray motion.* an error. */}
      <LazyMotion features={loadMotionFeatures} strict>
      <ToastProvider>
        <AuthProvider>
          <UsageProvider>
            <a href="#main" className="skip-link">Skip to content</a>
            <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column' }}>
              <AppRoutes />
            </div>
            {/* "Walk through the door": above every page, so it survives the route change. */}
            <DoorSlot />
          </UsageProvider>
        </AuthProvider>
      </ToastProvider>
      </LazyMotion>
    </MotionConfig>
  );
}

const loadMotionFeatures = () => import('./lib/motionFeatures.js').then((mod) => mod.default);

const DoorOverlay = lazy(() => import('./components/room/DoorOverlay.jsx'));

/** Keeps the door's code out of the first download: it mounts the first time a debate starts, then stays. */
function DoorSlot() {
  const { phase } = useDoor();
  const used = useRef(false);
  if (phase !== 'idle') used.current = true;
  if (!used.current) return null;
  return (
    <Suspense fallback={null}>
      <DoorOverlay />
    </Suspense>
  );
}
