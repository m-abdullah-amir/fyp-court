import { useAuthContext } from '../context/AuthContext.jsx';

/** { user, status: 'loading'|'authed'|'guest', login, signup, logout } */
export function useAuth() {
  return useAuthContext();
}
