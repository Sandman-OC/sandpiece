// The game log as the player's view has it: public lines, and private lines
// only where they are the player's own, in the board's words (logWords.ts).
import { useEffect, useRef } from 'react';
import type { LogLine } from './logWords.ts';

export function GameLog({ lines, onFocusCard }: { lines: LogLine[]; onFocusCard: (cardId: string) => void }) {
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lines.length]);
  return (
    <section className="log" aria-label="Game log">
      <h2>Game log</h2>
      <ol ref={list}>
        {lines.map((line) => (
          <li key={line.id} className={line.heading ? 'new-turn' : undefined}>
            {line.heading && <span className="log-turn">{line.heading}</span>}
            {line.sourceCardId ? (
              <button type="button" className="log-entry" onClick={() => onFocusCard(line.sourceCardId!)}>
                {line.text}
              </button>
            ) : (
              <span className={line.id.endsWith(':result') ? 'log-entry log-result' : 'log-entry'}>{line.text}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
