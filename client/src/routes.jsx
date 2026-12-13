import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './components/layout/PageTransition.jsx';
import FullPageLoader from './components/layout/FullPageLoader.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';

// The landing page ships with the main bundle (it is where most visits start, so it paints with no
// loading step); every other page is its own chunk (React.lazy), so first visits never load room code.
const Login = lazy(() => import('./pages/Login.jsx'));
const Signup = lazy(() => import('./pages/Signup.jsx'));
const AppShell = lazy(() => import('./components/layout/AppShell.jsx'));
const NewDebate = lazy(() => import('./pages/NewDebate.jsx'));
const DebateRoom = lazy(() => import('./pages/DebateRoom.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const DebateDetail = lazy(() => import('./pages/DebateDetail.jsx'));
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
          <Route path="/debates/:id" element={<DebateDetail />} />
        </Route>
        <Route path="*" element={page(<NotFound />)} />
      </Routes>
    </AnimatePresence>
  );
}
