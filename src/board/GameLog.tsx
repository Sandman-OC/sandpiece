// The game log as the player's view has it: public lines, and private lines
// only where they are the player's own, in the board's words (logWords.ts).
import { useEffect, useRef } from 'react';
import type { LogLine } from './logWords.ts';

interface GameLogProps {
  lines: LogLine[];
  onFocusCard: (cardId: string) => void;
  /** In a replay, the lines the step being shown added, which are marked. */
  newLines?: ReadonlySet<string>;
}

export function GameLog({ lines, onFocusCard, newLines }: GameLogProps) {
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lines.length]);
  // Behind a phone's Log button the list is not drawn and keeps no scroll
  // position, so it scrolls to the newest line again once it is shown.
  useEffect(() => {
    const ol = list.current;
    if (!ol) return;
    const observer = new ResizeObserver(() => {
      ol.scrollTop = ol.scrollHeight;
    });
    observer.observe(ol);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="log" aria-label="Game log">
      <h2>Game log</h2>
      <ol ref={list}>
        {lines.map((line) => (
          <li
            key={line.id}
            className={[line.heading && 'new-turn', newLines?.has(line.id) && 'log-newest'].filter(Boolean).join(' ') || undefined}
          >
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
