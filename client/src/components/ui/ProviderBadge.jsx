import Badge from './Badge.jsx';
import { PROVIDERS } from '../../lib/agents.js';

/** "via Groq" pill with a dot in the provider's colour. Shows the model id as a tooltip. */
export default function ProviderBadge({ provider, model, size = 'sm', className }) {
  const p = PROVIDERS[provider] ?? PROVIDERS.mock;
  return (
    <Badge
      mono
      size={size}
      dot={p.color}
      className={className}
      title={model ? `Answered by ${p.label} (${model})` : `Answered by ${p.label}`}
    >
      via {p.label}
    </Badge>
  );
}
