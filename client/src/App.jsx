import { MotionConfig } from 'framer-motion';
import AppRoutes from './routes.jsx';
import AuroraBackground from './components/layout/AuroraBackground.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { UsageProvider } from './context/UsageContext.jsx';
import { usePageVisibility } from './hooks/usePageVisibility.js';

export default function App() {
  usePageVisibility();

  return (
    // reducedMotion="user": Framer Motion skips transform animations when the OS asks for less motion.
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <UsageProvider>
            <a href="#main" className="skip-link">Skip to content</a>
            <AuroraBackground />
            <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column' }}>
              <AppRoutes />
            </div>
          </UsageProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
