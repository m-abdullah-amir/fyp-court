import { Fragment } from 'react';
import Arch from '../courtyard/Arch.jsx';
import { AGENTS, ROUND_LABELS, providerLabel } from '../../lib/agents.js';
import { evidenceLine } from '../../lib/evidence.js';
import styles from './TranscriptList.module.css';

/**
 * The debate as text, round by round. Used by the room's transcript drawer and the transcript
 * accordion under a saved verdict. `entries`: [{ seq, round, agentKey, text, provider, fallback, cut, evidence }].
 */
export default function TranscriptList({ entries, empty = 'Finished speeches appear here.' }) {
  if (!entries.length) return <p className={styles.empty}>{empty}</p>;
  const rounds = [...new Set(entries.map((e) => e.round))];
  return rounds.map((round) => (
    <Fragment key={round}>
      <h3 className={styles.round}>Round {round}: {ROUND_LABELS[round]}</h3>
      {entries
        .filter((e) => e.round === round)
        .map((e) => {
          const agent = AGENTS[e.agentKey];
          return (
            <article key={e.seq} className={styles.entry}>
              <Arch agentKey={e.agentKey} label="" className={styles.avatar} />
              <div className={styles.body}>
                <p className={styles.who}>
                  <span className={styles.name} style={{ color: agent.nameColor }}>{agent.name}</span> {agent.title.toLowerCase()}
                </p>
                <p className={styles.text}>
                  {e.text}
                  {e.cut && ' (Cut off before finishing.)'}
                </p>
                {evidenceLine(e.evidence) && <p className={styles.evidence}>{evidenceLine(e.evidence)}</p>}
                {e.provider && (
                  <p className={styles.provider}>
                    {e.provider === 'mock' ? 'Mock (practice mode)' : providerLabel(e.provider)}
                    {e.fallback && `, after ${providerLabel(e.fallback.from)} was busy`}
                  </p>
                )}
              </div>
            </article>
          );
        })}
    </Fragment>
  ));
}
