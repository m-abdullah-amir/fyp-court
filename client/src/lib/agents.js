// Presentational info for the panel (colours, icons, copy). The server owns the real
// agent list (server/src/prompts/agents.js) and sends it in the `debate_created` event;
// this file only mirrors what the UI needs to draw them.
import { Sparkles, ShieldAlert, Cpu, Scale } from 'lucide-react';

export const AGENTS = {
  advocate: {
    key: 'advocate',
    name: 'Nova',
    title: 'The Advocate',
    color: 'var(--nova)',
    hex: '#34D399',
    icon: Sparkles,
    provider: 'gemini',
    blurb: 'Finds the strongest case for your idea: the real problem, the users, the demo and the career value.',
    thinking: 'Nova is gathering the best case for it...',
  },
  skeptic: {
    key: 'skeptic',
    name: 'Rex',
    title: 'The Skeptic',
    color: 'var(--rex)',
    hex: '#FB7185',
    icon: ShieldAlert,
    provider: 'groq',
    blurb: 'Asks who already built this, what could break, and how you will prove it works. Fair, never rude.',
    thinking: 'Rex is sharpening his arguments...',
  },
  engineer: {
    key: 'engineer',
    name: 'Atlas',
    title: 'The Engineer',
    color: 'var(--atlas)',
    hex: '#FBBF24',
    icon: Cpu,
    provider: 'openrouter',
    blurb: 'A calm supervisor who checks if 3 to 4 students can really ship it in 8 to 9 months, and how.',
    thinking: 'Atlas is checking the stack...',
  },
  judge: {
    key: 'judge',
    name: 'Sage',
    title: 'Panel Chair',
    color: 'var(--sage)',
    hex: '#A78BFA',
    icon: Scale,
    provider: 'groq',
    blurb: 'Listens to the whole debate, then hands down a score out of 100 and the fixes that matter most.',
    thinking: 'Sage is weighing the arguments...',
  },
};

export const DEBATERS = ['advocate', 'skeptic', 'engineer'];
export const PANEL = ['advocate', 'skeptic', 'engineer', 'judge'];

export const PROVIDERS = {
  gemini: { key: 'gemini', label: 'Gemini', color: 'var(--gemini)' },
  groq: { key: 'groq', label: 'Groq', color: 'var(--groq)' },
  openrouter: { key: 'openrouter', label: 'OpenRouter', color: 'var(--openrouter)' },
  mock: { key: 'mock', label: 'Mock', color: 'var(--mock)' },
};

export const providerLabel = (key) => PROVIDERS[key]?.label ?? 'AI';

export const ROUND_LABELS = { 1: 'Opening statements', 2: 'Rebuttals' };
