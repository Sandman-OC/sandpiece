// The game log and the engine's questions in the board's own words. The
// engine names the players by the names the match was made with ("Player",
// "Computer"); the board calls them "You" and the computer (or the opponent,
// in a puzzle), folds each turn's start into one line, heads each turn with
// whose turn it is, and adds a line with each battle's powers and result.
import type { ProjectedLogEntry, ProjectedPlayerState } from '@tcg/op-engine';
import type { CatalogCard } from '../catalog/catalog.ts';
import type { BattleOutcome } from '../game/protocol.ts';

export interface LogNames {
  /** The name the engine gives the player's seat. */
  me: string;
  /** The name the engine gives the other seat. */
  them: string;
  /** What the board calls the other seat at the start of a sentence: "The computer". */
  opponent: string;
}

export interface LogLine {
  id: string;
  text: string;
  /** The card a click on the line shows, when the line names one the player may see. */
  sourceCardId: string | null;
  /** Set on the first line of setup and of each turn. */
  heading: string | null;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "You" takes the verb's plain form: draws → draw, attaches → attach, is → are.
// Words that are not a third-person verb (may, accepted, won) stay.
function plainVerb(word: string): string {
  const irregular: Record<string, string> = { is: 'are', has: 'have', does: 'do', was: 'were' };
  if (irregular[word]) return irregular[word]!;
  if (!/^[a-z]+s$/.test(word) || word.endsWith('ss')) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(sh|ch|x|z|ss|o)es$/.test(word)) return word.slice(0, -2);
  return word.slice(0, -1);
}

/** Rewrites one engine sentence with the board's names for the two players. */
export function speak(message: string, names: LogNames): string {
  const opponentInSentence = names.opponent.charAt(0).toLowerCase() + names.opponent.slice(1);
  // A name starts a sentence at the start of the text or after a full stop.
  const named = new RegExp(`(^|[.!?]\\s+|\\b)(${escape(names.me)}|${escape(names.them)})('s)?\\b( [a-z]+)?`, 'g');
  return message
    .replace(named, (_whole, before: string, who: string, possessive: string | undefined, next: string | undefined, offset: number) => {
      const starts = offset === 0 || /[.!?]\s+$/.test(before);
      const mine = who === names.me;
      let words: string;
      if (possessive) words = mine ? (starts ? 'Your' : 'your') : `${starts ? names.opponent : opponentInSentence}'s`;
      else if (mine) words = starts ? 'You' : 'you';
      else words = starts ? names.opponent : opponentInSentence;
      const verb = next && mine && !possessive && starts ? ` ${plainVerb(next.slice(1))}` : (next ?? '');
      return `${before}${words}${verb}`;
    })
    .replace(/(^|[.!?]\s+)You ([^.!?]*?) and ([a-z]+s)\b/g, (_whole, before: string, middle: string, verb: string) =>
      // "Player accepted mulligan and redraws 5 cards.": the player's second verb agrees too.
      `${before}You ${middle} and ${plainVerb(verb)}`,
    );
}

// The engine's lines for a turn's start, which fold into one.
const ENTERS = /^(.+) enters (Refresh|Draw|DON!! phase|Main)\.$/;
const DRAWS_HIDDEN = /^(.+) draws (\d+) cards?\.$/;
const DRAWS_SEEN = /^(.+) draws for turn: (.+)\.$/;
const ADDS_DON = /^(.+) adds (\d+) DON!! from the DON!! deck to the cost area active\.$/;

// The engine's lines that say how a battle ended, which the result line
// replaces: it gives the same outcome with both powers.
const NO_DAMAGE = 'The attack does not deal damage.';
const KO = / is K\.O\.'d\.$/;
// Lines the result line goes before when the battle keeps them.
const OUTCOME = / cannot be K\.O\.'d\.$| wins by dealing the final damage\.$/;
// A Life card taken by damage, as the other player's line and the player's own private line say it.
const LIFE_TAKEN = / takes 1 damage\.$| trashes 1 Life card due to \[Banish\]\.$|^You (took|revealed|placed) .+ from Life|from your Life by \[Banish\]\.$/;

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];
export function ordinal(n: number): string {
  if (ORDINALS[n - 1]) return ORDINALS[n - 1]!;
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** "Turn 3 · Your second turn": the game's turn, then whose own turn it is. */
export function turnHeading(turn: number, mine: boolean, own: number, opponent: string): string {
  return `Turn ${turn} · ${mine ? 'Your' : `${opponent}'s`} ${ordinal(own)} turn`;
}

function battleResult(outcome: BattleOutcome, attack: string | undefined, damage: number): string {
  const [attacker, target] = attack?.match(/^(.+) attacks (.+)\.$/)?.slice(1) ?? ['The attacker', 'the target'];
  let what: string;
  if (outcome.result === 'ko') what = 'K.O.';
  else if (outcome.result === 'hit') what = damage > 0 ? `${damage} damage` : 'final damage';
  else if (outcome.attackPower >= outcome.defensePower) what = 'no K.O.';
  else what = 'attack fails';
  return `${attacker} ${outcome.attackPower} vs ${target} ${outcome.defensePower} · ${what}`;
}

/**
 * The log as the board shows it. counterOf gives the counter a card of the
 * named seat's trash added, by the card's name, or null when it cannot tell.
 */
export function boardLog(
  logs: ProjectedLogEntry[],
  battles: Record<string, BattleOutcome>,
  names: LogNames,
  counterOf: (seatName: string, cardName: string) => number | null = () => null,
): LogLine[] {
  const lines: LogLine[] = [];
  const turnsTaken = new Map<string, number>();
  let heading: string | null = null;
  let group: string | null = null;
  // The turn's folded start line, filled in as its parts arrive.
  let start: { line: LogLine; who: string; drew: string | null; don: number } | null = null;
  const battleLines = new Map<string, { attack: string | undefined; resultShown: boolean }>();
  const push = (line: Omit<LogLine, 'heading'>) => {
    lines.push({ ...line, heading });
    heading = null;
  };
  const sayStart = () => {
    if (!start) return;
    const { who, drew, don } = start;
    const mine = who === names.me;
    const verb = (plain: string) => (mine ? plain : `${plain}s`);
    const parts = [drew && `${verb('draw')} ${drew}`, don > 0 && `${verb('add')} ${don} DON!!`].filter(Boolean);
    start.line.text = `${mine ? 'You' : names.opponent} ${parts.length > 0 ? parts.join(' and ') : `${verb('start')} the turn`}.`;
  };

  for (const entry of logs) {
    const key = entry.phase === 'setup' ? 'setup' : `turn ${entry.turn}`;
    if (key !== group) {
      group = key;
      start = null;
      heading = key === 'setup' ? 'Setup' : `Turn ${entry.turn}`;
    }
    const message = entry.message;
    const enters = message.match(ENTERS);
    if (enters && entry.phase !== 'setup') {
      const who = enters[1]!;
      if (!start) {
        const own = (turnsTaken.get(who) ?? 0) + 1;
        turnsTaken.set(who, own);
        if (heading) heading = turnHeading(entry.turn, who === names.me, own, names.opponent);
        push({ id: entry.id, text: '', sourceCardId: null });
        start = { line: lines[lines.length - 1]!, who, drew: null, don: 0 };
        sayStart();
      }
      continue;
    }
    if (start && entry.phase === 'draw') {
      const seen = message.match(DRAWS_SEEN);
      const hidden = message.match(DRAWS_HIDDEN);
      if ((seen ?? hidden)?.[1] === start.who) {
        start.drew = seen ? seen[2]! : `${hidden![2]} card${hidden![2] === '1' ? '' : 's'}`;
        sayStart();
        continue;
      }
    }
    if (start && entry.phase === 'don') {
      const adds = message.match(ADDS_DON);
      if (adds?.[1] === start.who) {
        start.don += Number(adds[2]);
        sayStart();
        continue;
      }
    }

    let text = message;
    const counters = message.match(/^(.+) counters with (.+)\.$/);
    if (counters) {
      const amounts = counters[2]!.split(', ').map((card) => counterOf(counters[1]!, card));
      const total = amounts.reduce<number>((sum, n) => sum + (n ?? 0), 0);
      if (total > 0 && amounts.every((n) => n !== null)) text = `${message.slice(0, -1)} (+${total}).`;
    }

    const battleId = entry.eventId?.startsWith('battle-') ? entry.eventId : null;
    const outcome = battleId ? battles[battleId] : undefined;
    if (battleId && outcome) {
      const seen = battleLines.get(battleId) ?? { attack: undefined, resultShown: false };
      battleLines.set(battleId, seen);
      if (!seen.attack && / attacks .+\.$/.test(message)) seen.attack = message;
      const replaced = message === NO_DAMAGE || (outcome.result === 'ko' && KO.test(message) && !seen.resultShown);
      if (!seen.resultShown && (replaced || OUTCOME.test(message) || LIFE_TAKEN.test(message))) {
        seen.resultShown = true;
        const result = battleResult(outcome, seen.attack, damageOf(logs, battleId));
        push({ id: `${battleId}:result`, text: speak(result, names), sourceCardId: null });
      }
      if (replaced) continue;
    }
    push({ id: entry.id, text: speak(text, names), sourceCardId: entry.sourceCardId });
  }
  return lines;
}

/**
 * The counter a card adds, read from its owner's trash, where a counter goes
 * once used: a Character's printed counter, or 0 for an Event, whose power
 * comes on its own effect line. Null when two cards of that name in the trash
 * differ, as the line does not say which was used.
 */
export function counterFromTrash(
  players: Record<string, ProjectedPlayerState>,
  catalogCard: (cardId: string | null) => Pick<CatalogCard, 'name' | 'type' | 'counter'> | undefined,
) {
  return (seatName: string, cardName: string): number | null => {
    const owner = Object.values(players).find((p) => p.playerName === seatName);
    const counters = new Set(
      (owner?.trash ?? [])
        .map((card) => catalogCard(card.cardId))
        .filter((card) => card?.name === cardName)
        .map((card) => (card!.type === 'character' ? (card!.counter ?? 0) : 0)),
    );
    return counters.size === 1 ? [...counters][0]! : null;
  };
}

// The Life cards a battle took: one line for each, public or the player's own.
function damageOf(logs: ProjectedLogEntry[], battleId: string): number {
  return logs.filter((e) => e.eventId === battleId && LIFE_TAKEN.test(e.message)).length;
}
