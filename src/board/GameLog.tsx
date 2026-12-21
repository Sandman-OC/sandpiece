// The game log as the player's view has it: public lines, and private lines
// only where they are the player's own.
import { useEffect, useRef } from 'react';
import type { ProjectedLogEntry } from '@tcg/op-engine';

export function GameLog({ logs, onFocusCard }: { logs: ProjectedLogEntry[]; onFocusCard: (cardId: string) => void }) {
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [logs.length]);
  let lastTurn = -1;
  return (
    <section className="log" aria-label="Game log">
      <h2>Game log</h2>
      <ol ref={list}>
        {logs.map((entry) => {
          const turnHeading = entry.turn !== lastTurn && entry.turn > 0;
          lastTurn = entry.turn;
          return (
            <li key={entry.id} className={turnHeading ? 'new-turn' : undefined}>
              {turnHeading && <span className="log-turn">Turn {entry.turn}</span>}
              {entry.sourceCardId ? (
                <button type="button" className="log-entry" onClick={() => onFocusCard(entry.sourceCardId!)}>
                  {entry.message}
                </button>
              ) : (
                <span className="log-entry">{entry.message}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
