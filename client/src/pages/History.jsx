import EmptyState from '../components/ui/EmptyState.jsx';
import Button from '../components/ui/Button.jsx';

// Placeholder until Stage 6 builds the real history page.
export default function History() {
  return (
    <div className="container page">
      <EmptyState
        title="No debates yet"
        text="Your first one takes about a minute."
        action={<Button to="/new">Start a debate</Button>}
      />
    </div>
  );
}
