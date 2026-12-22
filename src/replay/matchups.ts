// Your record against each Leader the computer played, from the replays kept
// in this browser, level by level: the Replays page's Your matchups table.
import type { Level } from '../game/protocol.ts';
import type { GameRecord } from './record.ts';

export interface WonLost {
  won: number;
  lost: number;
}

export interface MatchupRow {
  /** The computer's Leader. */
  leader: string;
  /** Only the levels it was played at. */
  levels: Partial<Record<Level, WonLost>>;
  total: WonLost;
}

/**
 * Won and lost against each opponent Leader, the most games first. A draw or
 * an unfinished game is neither, so it is left out.
 */
export function yourMatchups(records: readonly GameRecord[]): MatchupRow[] {
  const rows = new Map<string, MatchupRow>();
  for (const record of records) {
    const winner = record.result?.winner;
    if (winner !== 'player' && winner !== 'computer') continue;
    const leader = record.decks.computer.leader;
    const row = rows.get(leader) ?? { leader, levels: {}, total: { won: 0, lost: 0 } };
    const level = (row.levels[record.settings.level] ??= { won: 0, lost: 0 });
    const side = winner === 'player' ? 'won' : 'lost';
    level[side]++;
    row.total[side]++;
    rows.set(leader, row);
  }
  const games = (r: MatchupRow) => r.total.won + r.total.lost;
  return [...rows.values()].sort((a, b) => games(b) - games(a) || (a.leader < b.leader ? -1 : 1));
}
