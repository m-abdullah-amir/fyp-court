import EmptyState from '../components/ui/EmptyState.jsx';
import { useAuth } from '../hooks/useAuth.js';

// Placeholder until Stage 4 builds the real form.
export default function NewDebate() {
  const { user } = useAuth();
  return (
    <div className="container page">
      <EmptyState title={`Welcome, ${user?.name?.split(' ')[0] ?? 'there'}`} text="The debate form arrives in the next stage." />
    </div>
  );
}
