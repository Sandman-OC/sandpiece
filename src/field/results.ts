// Leader-against-Leader match results, counted from the pairings and
// standings Limitless publishes for each event (scripts/fetch-field.ts).
// Pairings name players, not decks, so each match is joined to its two
// Leaders through that event's standings. Player ids are used only to make
// that join: what countMatchups() returns holds Leader ids and counts alone,
// so a player's name or id cannot reach the file written from it.
import type { FieldMatchups, PairResult } from './types.ts';

/** One standing as Limitless sends it; only the fields the join reads. */
export interface ResultStanding {
  player: string;
  deck?: { id?: string } | null;
  decklist?: { leader?: { set: string; number: string } } | null;
}

/**
 * One pairing as Limitless sends it. player2 is absent for a bye; winner is
 * a player's id, 0 for a tie or -1 for a double loss.
 */
export interface ResultPairing {
  player1: string;
  player2?: string | null;
  winner: string | number | null;
}

export interface EventResults {
  standings: readonly ResultStanding[];
  pairings: readonly ResultPairing[];
}

export type MatchupCounts = Pick<FieldMatchups, 'events' | 'matches' | 'unknown' | 'pairs' | 'mirrors'>;

/** The Leader a standing played: its published list's Leader, else the deck Limitless filed it under. */
export function standingLeader(s: ResultStanding): string | undefined {
  const leader = s.decklist?.leader;
  return leader ? `${leader.set}-${leader.number}` : (s.deck?.id ?? undefined);
}

/**
 * Counts every event's matches by the two Leaders that played them. Byes are
 * skipped; a match whose player has no Leader in the standings, or whose
 * winner is none of the three results, is counted as unknown, not guessed.
 */
export function countMatchups(events: Iterable<EventResults>): MatchupCounts {
  const pairs = new Map<string, PairResult>();
  const mirrors = new Map<string, { leader: string; matches: number; ties: number; doubleLosses: number }>();
  let eventCount = 0;
  let matches = 0;
  let unknown = 0;
  for (const event of events) {
    eventCount++;
    const leaderOf = new Map<string, string>();
    for (const s of event.standings) {
      const leader = standingLeader(s);
      if (leader) leaderOf.set(s.player, leader);
    }
    for (const p of event.pairings) {
      if (!p.player2) continue;
      const one = leaderOf.get(p.player1);
      const two = leaderOf.get(p.player2);
      // Limitless sends the winner as a string id, and 0 / -1 as numbers;
      // String() keeps the comparison the same whichever it sends.
      const winner = String(p.winner);
      const result = winner === p.player1 ? 1 : winner === p.player2 ? 2 : winner === '0' ? 'tie' : winner === '-1' ? 'double' : null;
      if (!one || !two || result === null) {
        unknown++;
        continue;
      }
      matches++;
      if (one === two) {
        const m = mirrors.get(one) ?? { leader: one, matches: 0, ties: 0, doubleLosses: 0 };
        m.matches++;
        if (result === 'tie') m.ties++;
        if (result === 'double') m.doubleLosses++;
        mirrors.set(one, m);
        continue;
      }
      // Each pair is kept once, its Leaders in sorted order; wins and losses
      // are the first Leader's.
      const [a, b] = one < two ? [one, two] : [two, one];
      const key = `${a} ${b}`;
      const pair = pairs.get(key) ?? { leaders: [a, b], wins: 0, losses: 0, ties: 0, doubleLosses: 0 };
      if (result === 'tie') pair.ties++;
      else if (result === 'double') pair.doubleLosses++;
      else if ((result === 1 ? one : two) === a) pair.wins++;
      else pair.losses++;
      pairs.set(key, pair);
    }
  }
  const byKey = <T>(m: Map<string, T>) => [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([, v]) => v);
  return { events: eventCount, matches, unknown, pairs: byKey(pairs), mirrors: byKey(mirrors) };
}
