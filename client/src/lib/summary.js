import { DISCLAIMER } from './site.js';

const LABELS = {
  originality: 'Originality',
  relevance: 'Relevance',
  technical: 'Technical depth',
  feasibility: 'Feasibility',
  scope: 'Scope',
};

/** Plain-text summary of a verdict for "Copy summary" (paste into chat, email or a report). */
export function buildSummary(idea, verdict) {
  const scores = Object.entries(LABELS)
    .filter(([key]) => verdict.categoryScores?.[key])
    .map(([key, label]) => `${label} ${verdict.categoryScores[key].score}/${verdict.categoryScores[key].max}`)
    .join(', ');
  const fixes = verdict.improvements
    .slice(0, 3)
    .map((imp, i) => `${i + 1}. ${imp.title}: ${imp.detail}`)
    .join('\n');

  return [
    `FYP Debate Panel verdict: ${idea.title}`,
    `Score: ${verdict.totalScore}/100 (${verdict.fypLabel})`,
    scores,
    '',
    verdict.summary,
    '',
    'Top improvements:',
    fixes,
    '',
    `(${DISCLAIMER})`,
  ].join('\n');
}
