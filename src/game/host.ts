// One game against the computer. The host holds the whole match; everything
// it hands the page is built from playerView, and the computer gets its own
// seat's view through botRequest, so each sees only what its seat may know.
import type { ProjectedLogEntry } from '@tcg/op-engine';
import {
  applyMove,
  createMatch,
  isFinished,
  judgePrompts,
  legalMoves,
  otherSeat,
  playerView,
  seatsToMove,
  settleJudgePrompts,
  type GameCommand,
  type Match,
  type Seat,
} from '../engine/adapter.ts';
import { computerFor, type ComputerPlayer } from './computer.ts';
import { deckFor } from './decks.ts';
import type { BattleOutcome, BoardSnapshot, GameSettings, Snapshot } from './protocol.ts';

export const PLAYER_SEAT: Seat = 'south';
export const COMPUTER_SEAT: Seat = otherSeat(PLAYER_SEAT);

export class GameHost {
  readonly settings: GameSettings;
  private match: Match;
  private readonly computer: ComputerPlayer;
  private refusal: string | null = null;

  constructor(settings: GameSettings) {
    this.settings = settings;
    // The two decks draw from different seeds so a mirror match does not
    // shuffle both decks the same way.
    this.match = createMatch({
      seed: settings.seed,
      firstPlayer: settings.order === 'first' ? PLAYER_SEAT : COMPUTER_SEAT,
      players: {
        [PLAYER_SEAT]: { ...deckFor(settings.player, `${settings.seed}:player`), name: 'Player' },
        [COMPUTER_SEAT]: { ...deckFor(settings.computer, `${settings.seed}:computer`), name: 'Computer' },
      } as Record<Seat, ReturnType<typeof deckFor>>,
    });
    this.computer = computerFor(settings.level, settings.seed);
    this.settle();
  }

  get finished(): boolean {
    return isFinished(this.match);
  }

  /** True when the computer has a move to make now. */
  computerToMove(): boolean {
    return seatsToMove(this.match).includes(COMPUTER_SEAT);
  }

  /** Plays one computer move. Returns false when it had none to make. */
  stepComputer(): boolean {
    if (!this.computerToMove()) return false;
    const moves = legalMoves(this.match, COMPUTER_SEAT);
    if (moves.length === 0) return false;
    const choice = this.computer.choose(this.match, COMPUTER_SEAT);
    const result = applyMove(this.match, choice);
    if (!result.accepted) {
      throw new Error(`The engine refused the computer's move ${JSON.stringify(choice)}: ${result.reason}`);
    }
    this.match = result.match;
    this.settle();
    return true;
  }

  /** Applies a command from the player. Only commands for the player's seat are taken. */
  play(command: GameCommand): boolean {
    if (command.seat !== PLAYER_SEAT) {
      this.refusal = 'That move is not yours to make.';
      return false;
    }
    const result = applyMove(this.match, command);
    if (!result.accepted) {
      this.refusal = result.reason ?? 'The engine refused that move.';
      return false;
    }
    this.refusal = null;
    this.match = result.match;
    this.settle();
    return true;
  }

  snapshot(): Snapshot {
    return playerSnapshot(this.match, this.settings, this.refusal);
  }

  // The engine hands effects it cannot run to a judge; with no judge at the
  // table they are settled at once, as TCG Engines' own bot harness does.
  private settle() {
    while (judgePrompts(this.match).length > 0) {
      const before = this.match;
      this.match = settleJudgePrompts(this.match);
      if (this.match === before || judgePrompts(this.match).length === judgePrompts(before).length) break;
    }
  }
}

/** What the page receives: built from the player's view and the player's own moves only. */
export function playerSnapshot(match: Match, settings: GameSettings, refusal: string | null = null): Snapshot {
  return { settings, ...seatSnapshot(match, refusal) };
}

/** The player's view and moves, for any mode the board plays. */
export function seatSnapshot(match: Match, refusal: string | null = null): BoardSnapshot {
  const toMove = seatsToMove(match);
  const computerToMove = toMove.includes(COMPUTER_SEAT);
  const view = playerView(match, PLAYER_SEAT);
  return {
    seat: PLAYER_SEAT,
    view: { ...view, logs: view.logs.map(ownLogLine) },
    // Jo-Ken-Po lets both seats act at once; the computer goes first so the
    // player never answers a position that is about to change.
    moves: toMove.includes(PLAYER_SEAT) && !computerToMove ? legalMoves(match, PLAYER_SEAT) : [],
    computerToMove,
    turnsStarted: {
      [PLAYER_SEAT]: match.state.players[PLAYER_SEAT].turnsStarted ?? 0,
      [COMPUTER_SEAT]: match.state.players[COMPUTER_SEAT].turnsStarted ?? 0,
    } as Record<Seat, number>,
    refusal,
    battles: battleOutcomes(match),
  };
}

// The engine records each battle's compared powers on a public battleResolved
// event, which the player's view leaves out. A battle whose attacker or target
// left the field before the powers were compared has no result to show.
function battleOutcomes(match: Match): Record<string, BattleOutcome> {
  const outcomes: Record<string, BattleOutcome> = {};
  for (const event of match.state.eventHistory) {
    if (event.type !== 'battleResolved' || event.visibility !== 'public' || !event.eventId) continue;
    const { attackPower, defensePower, result } = event.payload;
    if (typeof attackPower !== 'number' || typeof defensePower !== 'number') continue;
    if (result !== 'hit' && result !== 'ko' && result !== 'blocked' && result !== 'no_damage') continue;
    outcomes[event.eventId] = { attackPower, defensePower, result };
  }
  return outcomes;
}

// A log line that is not public keeps the computer's private message out
// already, but it still names its cards by id. Those ids stay only on the
// player's own lines.
function ownLogLine(entry: ProjectedLogEntry): ProjectedLogEntry {
  if (entry.visibility === 'public' || entry.actor === PLAYER_SEAT) return entry;
  return { ...entry, sourceCardId: null, sourceInstanceId: null, targetIds: [] };
}
