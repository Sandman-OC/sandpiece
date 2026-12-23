// The Suggestions panel beside the board: the computer's likely deck types
// and the plays Sandpiece's Pro suggests for the player's decision now, as
// the game's worker found them from the player's own seat (src/game/coach.ts).
import type { Move } from '../engine/adapter.ts';
import type { BotDecision } from '../bots/protocol.ts';
import type { Coach, CoachTypes } from '../game/coach.ts';
import { catalogCard, moveSource } from './cards.ts';

/** A deck type's name: the cards that set it apart, or "All lists" for a Leader with one type. */
export function typeName(type: CoachTypes['types'][number]): string {
  const names = type.marks.map((id) => catalogCard(id)?.name ?? id);
  return names.length ? names.join(' and ') : 'All lists';
}

const decisionKey = (d: BotDecision) => ('moveId' in d ? d.moveId : JSON.stringify(d.command));

/** The legal move a suggested decision makes, when it is one of the listed moves. */
export function suggestedMove(decision: BotDecision, moves: readonly Move[]): Move | undefined {
  return 'moveId' in decision ? moves.find((m) => m.id === decision.moveId) : undefined;
}

/** The card a suggested decision plays or attacks with, for the board to edge. */
export function suggestedSource(decision: BotDecision, moves: readonly Move[]): string | null {
  const move = suggestedMove(decision, moves);
  return move ? moveSource(move) : null;
}

interface PlaysProps {
  coach: Coach;
  moves: readonly Move[];
  /** A move's words as the board shows them. */
  label: (move: Move) => string;
}

export function Plays({ coach, moves, label }: PlaysProps) {
  const { types, plays } = coach;
  const describe = (decision: BotDecision): string => {
    const move = suggestedMove(decision, moves);
    // A suggested play stands for every slot its card could take (mergeSuggestions).
    if (move) return move.command.type === 'playCard' ? label(move).replace(/ in slot \d+$/, '') : label(move);
    if ('command' in decision) {
      const spec = moves.find((m) => m.choice?.promptId === decision.command.promptId)?.choice;
      const picked = (decision.command.selectedIds ?? []).map((id) => spec?.options.find((o) => o.id === id)?.label ?? id);
      return picked.length ? `Pick ${picked.join(', ')}` : 'Pick none';
    }
    return 'A move no longer listed';
  };
  const found = plays?.suggestions;
  const byType =
    types && types.confirmed === null && types.types.length > 1 && found && new Set(found.byType.map((t) => decisionKey(t.decision))).size > 1
      ? found.byType
      : [];
  return (
    <section className="plays" aria-label="Suggested plays" data-testid="plays">
      <h2>Suggested plays</h2>
      <p className="plays-note">Sandpiece's Pro's view, not a proven best.</p>
      {types ? (
        <div className="plays-types" aria-label="Their likely deck type">
          <h3>
            Their deck: {catalogCard(types.leaderId)?.name ?? types.leaderId} · {types.lists} {types.lists === 1 ? 'list' : 'lists'}
          </h3>
          <ul>
            {types.types.map((type, i) => (
              <li key={i} data-testid="deck-type" className={types.confirmed === i ? 'confirmed' : undefined}>
                <span className="type-name">{typeName(type)}</span>
                <span className="type-lists">{type.lists} lists</span>
                <span className="type-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round(type.share * 100)}%` }} />
                </span>
                <span className="type-share">{Math.round(type.share * 100)}%</span>
                {types.confirmed === i && types.types.length > 1 && <strong className="type-confirmed">Confirmed</strong>}
              </li>
            ))}
          </ul>
          {types.fitsNoList && (
            <p className="plays-warn" data-testid="fits-no-list">
              Fits no tournament list well: no saved list holds every card seen, so the shares say only which type it is least unlike.
            </p>
          )}
          <p className="plays-help">
            From {types.seen} {types.seen === 1 ? 'card' : 'cards'} of theirs seen. Confirmed at 90% or more.
          </p>
        </div>
      ) : (
        <p className="plays-help">No tournament list for their Leader is saved, so Pro guesses their cards from the Leader's colours.</p>
      )}
      <div className="plays-yours">
        <h3>Your plays</h3>
        {!plays ? (
          <p className="plays-help">Plays show when you have a choice to make.</p>
        ) : plays.status === 'failed' ? (
          <p className="plays-warn" role="alert">
            The search stopped with an error{plays.error ? `: ${plays.error}` : '.'}
          </p>
        ) : !found ? (
          <p className="plays-help" data-testid="plays-thinking">
            Thinking…
          </p>
        ) : (
          <>
            <ol className="plays-list">
              {found.moves.map((m) => (
                <li key={decisionKey(m.decision)} data-testid="play">
                  <span className="play-move">{describe(m.decision)}</span>
                  <span className="play-stats">
                    {m.sure
                      ? 'Wins in every guess'
                      : found.guesses > 0
                        ? `Best in ${m.bestIn} of ${found.guesses} guesses`
                        : 'Not yet weighed in a guess'}
                    {m.score !== null && <> · average {m.score.toFixed(2)}</>}
                  </span>
                </li>
              ))}
            </ol>
            {plays.status === 'thinking' && <p className="plays-help">Still searching…</p>}
            {byType.length > 0 && (
              <div className="plays-by-type" data-testid="plays-by-type">
                <h3>Best play by deck type</h3>
                <ul>
                  {byType.map((t) => (
                    <li key={t.type}>
                      <span className="type-name">{typeName(types!.types[t.type]!)}:</span> {describe(t.decision)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="plays-help">Averages run from 0, a loss, to 1, a win, over Pro's guesses at the cards you cannot see.</p>
          </>
        )}
      </div>
    </section>
  );
}
