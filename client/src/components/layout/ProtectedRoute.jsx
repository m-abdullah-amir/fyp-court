import { useIsPresent } from 'framer-motion';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import FullPageLoader from './FullPageLoader.jsx';

/**
 * Route guard: shows a short loader while GET /auth/me resolves, then renders the page
 * or sends the user to /login (remembering where they wanted to go).
 *
 * While the page is animating out (e.g. right after logout navigates to "/"), it keeps
 * rendering the old page instead of redirecting, so the exit animation can't hijack the
 * navigation and send the user to /login.
 */
export default function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  const isPresent = useIsPresent();

  if (!isPresent) return children;
  if (status === 'loading') return <FullPageLoader label="Checking your session" />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}
