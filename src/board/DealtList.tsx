// Names the tournament list the computer was dealt: its event, date and
// placing, and any cards a flex variant swapped. Shown once the game is over
// and in its replay, never while it is played.
import type { DealtList } from '../field/deal.ts';
import { catalogCard } from './cards.ts';
import { ordinal } from './logWords.ts';

const name = (id: string) => catalogCard(id)?.name ?? id;

export function placingText(dealt: DealtList): string {
  return dealt.placing === null
    ? `dropped out of ${dealt.event.players} players`
    : `${ordinal(dealt.placing)} of ${dealt.event.players} players`;
}

export function DealtListText({ dealt }: { dealt: DealtList }) {
  return (
    <p className="dealt-list" data-testid="dealt-list">
      The computer played a {name(dealt.leader)} list from <cite>{dealt.event.name.trim()}</cite>, {dealt.event.date}:{' '}
      {placingText(dealt)}.
      {dealt.swaps.length > 0 && (
        <>
          {' '}
          Swapped in for this game:{' '}
          {dealt.swaps.map((s, i) => (
            <span key={s.out}>
              {i > 0 && '; '}
              {s.copies} {name(s.in)} <span className="mono">{s.in}</span> for {name(s.out)} <span className="mono">{s.out}</span>
            </span>
          ))}
          .
        </>
      )}
    </p>
  );
}
