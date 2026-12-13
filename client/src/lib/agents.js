// The panel as the UI draws it. The server owns the real prompts (server/src/prompts/agents.js) and
// sends a colour in `debate_created`; the UI ignores that colour and styles each agent by its key.
// Agents are drawn as an arch with a large initial (no icons).

export const AGENTS = {
  advocate: {
    key: 'advocate',
    name: 'Valeria',
    initial: 'V',
    pronoun: 'she',
    role: 'Advocate',
    title: 'The advocate',
    color: 'var(--room-advocate)',
    nameColor: 'var(--name-advocate)',
    hex: '#155C45',
    nameHex: '#5FD9A8',
    provider: 'gemini',
    blurb: 'Makes the strongest honest case for your idea: the real problem, the users, the demo and what it does for your career.',
    thinking: 'Valeria is gathering the best case for it...',
    sampleLine: 'It solves a real problem, and you can demo it in two minutes.',
    question: 'Who is this really for, and why would they care?',
  },
  skeptic: {
    key: 'skeptic',
    name: 'Fox',
    initial: 'F',
    pronoun: 'he',
    role: 'Skeptic',
    title: 'The skeptic',
    color: 'var(--room-skeptic)',
    nameColor: 'var(--name-skeptic)',
    hex: '#8F321C',
    nameHex: '#FF8A5C',
    provider: 'groq',
    blurb: 'Asks who already built this, what could break, and how you will prove it works. Fair, never rude.',
    thinking: 'Fox is sharpening his arguments...',
    sampleLine: 'Who else has already built this?',
    question: 'Who else has already built this?',
  },
  engineer: {
    key: 'engineer',
    name: 'Jude',
    initial: 'J',
    pronoun: 'she',
    role: 'Engineer',
    title: 'The engineer',
    color: 'var(--room-engineer)',
    nameColor: 'var(--name-engineer)',
    hex: '#1F4A85',
    nameHex: '#7DB8FF',
    provider: 'openrouter',
    blurb: 'A calm supervisor who checks whether 3 or 4 students can really ship it in 8 or 9 months, and how.',
    thinking: 'Jude is checking the stack...',
    sampleLine: 'Cut it to one core feature by month three, then earn the rest.',
    question: 'What will you have working by month three?',
  },
  judge: {
    key: 'judge',
    name: 'Titan',
    initial: 'T',
    pronoun: 'he',
    role: 'Judge',
    title: 'The judge',
    color: 'var(--room-judge)',
    nameColor: 'var(--name-judge)',
    hex: '#5A1E36',
    nameHex: '#F0C75E',
    provider: 'groq',
    blurb: 'Listens to the whole debate, then gives a score out of 100 and the fixes that matter most.',
    thinking: 'Titan is weighing the arguments...',
    sampleLine: 'Solid FYP. Now prove the core feature works.',
    question: 'How will you prove it works?',
  },
};

/** The three panelists on the bench, left to right. */
export const DEBATERS = ['advocate', 'skeptic', 'engineer'];
export const PANEL = ['advocate', 'skeptic', 'engineer', 'judge'];

/** Turn order (mirrors the server): seq -> who speaks, in which round, and who they answer. */
export const TURNS = [
  { seq: 1, round: 1, agentKey: 'advocate', replyTo: [] },
  { seq: 2, round: 1, agentKey: 'skeptic', replyTo: [] },
  { seq: 3, round: 1, agentKey: 'engineer', replyTo: [] },
  { seq: 4, round: 2, agentKey: 'advocate', replyTo: ['skeptic'] },
  { seq: 5, round: 2, agentKey: 'skeptic', replyTo: ['engineer', 'advocate'] },
  { seq: 6, round: 2, agentKey: 'engineer', replyTo: ['advocate', 'skeptic'] },
];
export const TURN_COUNT = TURNS.length;
export const turnFor = (seq) => TURNS.find((t) => t.seq === seq);

export const PROVIDERS = {
  gemini: { key: 'gemini', label: 'Gemini', color: 'var(--gemini)' },
  groq: { key: 'groq', label: 'Groq', color: 'var(--groq)' },
  openrouter: { key: 'openrouter', label: 'OpenRouter', color: 'var(--openrouter)' },
  mock: { key: 'mock', label: 'Mock', color: 'var(--mock)' },
};

export const providerLabel = (key) => PROVIDERS[key]?.label ?? 'AI';

export const ROUND_LABELS = { 1: 'Opening statements', 2: 'Rebuttals' };

/** "Fox and Valeria", "Jude, Fox and Valeria" */
export function joinNames(keys) {
  const names = keys.map((k) => AGENTS[k].name);
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
