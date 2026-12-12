import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './components/layout/PageTransition.jsx';
import FullPageLoader from './components/layout/FullPageLoader.jsx';

// Every page is its own chunk (React.lazy), so the landing bundle never ships Debate Room code.
const Landing = lazy(() => import('./pages/Landing.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const page = (element) => (
  <PageTransition>
    <Suspense fallback={<FullPageLoader />}>{element}</Suspense>
  </PageTransition>
);

export default function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={page(<Landing />)} />
        <Route path="*" element={page(<NotFound />)} />
      </Routes>
    </AnimatePresence>
  );
}
