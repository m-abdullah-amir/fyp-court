import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './components/layout/PageTransition.jsx';
import FullPageLoader from './components/layout/FullPageLoader.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';

// Every page is its own chunk (React.lazy), so the landing bundle never ships Debate Room code.
const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Signup = lazy(() => import('./pages/Signup.jsx'));
const AppShell = lazy(() => import('./components/layout/AppShell.jsx'));
const NewDebate = lazy(() => import('./pages/NewDebate.jsx'));
const DebateRoom = lazy(() => import('./pages/DebateRoom.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

// Logged-in pages share one key (the debate room is full screen and stands alone) so the app shell (top bar) stays put and only its content animates.
const APP_PATHS = ['/new', '/history', '/debates'];
const isAppPath = (pathname) => APP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

const page = (element) => (
  <PageTransition>
    <Suspense fallback={<FullPageLoader />}>{element}</Suspense>
  </PageTransition>
);

export default function AppRoutes() {
  const location = useLocation();
  const key = isAppPath(location.pathname) ? 'app' : location.pathname;

  return (
    <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
      <Routes location={location} key={key}>
        <Route path="/" element={page(<Landing />)} />
        <Route path="/login" element={page(<Login />)} />
        <Route path="/signup" element={page(<Signup />)} />
        <Route path="/debate" element={page(<ProtectedRoute><DebateRoom /></ProtectedRoute>)} />
        <Route element={page(<ProtectedRoute><AppShell /></ProtectedRoute>)}>
          <Route path="/new" element={<NewDebate />} />
          <Route path="/history" element={<History />} />
        </Route>
        <Route path="*" element={page(<NotFound />)} />
      </Routes>
    </AnimatePresence>
  );
}
