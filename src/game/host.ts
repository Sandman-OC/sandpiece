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
  type DeckList,
  type GameCommand,
  type Match,
  type Seat,
} from '../engine/adapter.ts';
import { BotMemory, botRequest } from '../bots/host.ts';
import type { BotReply, BotRequest } from '../bots/protocol.ts';
import { coachTypes, type CoachTypes } from './coach.ts';
import { newRecordId, RECORD_FORMAT, SANDPIECE_VERSION, type GameRecord, type GameResult } from '../replay/record.ts';
import { computerFor, type ComputerPlayer } from './computer.ts';
import type { DealtList } from '../field/deal.ts';
import { dealFor, deckFor } from './decks.ts';
import type { BattleOutcome, BoardSnapshot, GameSettings, Snapshot } from './protocol.ts';

export const PLAYER_SEAT: Seat = 'south';
export const COMPUTER_SEAT: Seat = otherSeat(PLAYER_SEAT);

export interface Decks {
  player: DeckList;
  computer: DeckList;
}

/** Both seats' deck lists for a game's settings, as dealt, and the computer's tournament list when its deck is one. */
export function decksFor(settings: GameSettings): Decks & { computerList: DealtList | null } {
  // The two decks draw from different seeds so a mirror match does not
  // shuffle both decks the same way.
  const computer = dealFor(settings.computer, `${settings.seed}:computer`);
  return {
    player: deckFor(settings.player, `${settings.seed}:player`),
    computer: computer.deck,
    computerList: computer.dealt,
  };
}

/** The position a game starts from; the live game and its replay both begin here. */
export function startMatch(settings: GameSettings, decks: Decks): Match {
  return settled(
    createMatch({
      seed: settings.seed,
      firstPlayer: settings.order === 'first' ? PLAYER_SEAT : COMPUTER_SEAT,
      players: {
        [PLAYER_SEAT]: { ...decks.player, name: 'Player' },
        [COMPUTER_SEAT]: { ...decks.computer, name: 'Computer' },
      } as Record<Seat, DeckList>,
    }),
  );
}

/**
 * Applies one command and settles what the engine leaves to a judge, as the
 * live game does after every move, so a replay passes the same positions.
 */
export function applyAndSettle(match: Match, command: GameCommand): { match: Match; refused: string | null } {
  const result = applyMove(match, command);
  if (!result.accepted) return { match, refused: result.reason ?? 'The engine refused that move.' };
  return { match: settled(result.match), refused: null };
}

// The engine hands effects it cannot run to a judge; with no judge at the
// table they are settled at once, as TCG Engines' own bot harness does.
function settled(match: Match): Match {
  while (judgePrompts(match).length > 0) {
    const before = match;
    match = settleJudgePrompts(match);
    if (match === before || judgePrompts(match).length === judgePrompts(before).length) break;
  }
  return match;
}

/** How a match ended, from the player's side; null while it goes on. */
export function resultOf(match: Match): GameResult | null {
  const { status, winner, finishReason } = match.state;
  if (status !== 'finished') return null;
  return { winner: winner === PLAYER_SEAT ? 'player' : winner === COMPUTER_SEAT ? 'computer' : 'draw', reason: finishReason };
}

export class GameHost {
  readonly settings: GameSettings;
  private match: Match;
  private readonly computer: ComputerPlayer;
  /** What the player's seat has seen of the computer's cards, as a bot's memory keeps it, for the Suggestions panel. */
  private readonly playerMemory = new BotMemory();
  private refusal: string | null = null;
  /** Every command either seat applied, kept for the game's replay. */
  readonly record: GameRecord;

  constructor(settings: GameSettings, startedAt = new Date()) {
    this.settings = settings;
    const { computerList, ...decks } = decksFor(settings);
    this.match = startMatch(settings, decks);
    this.computer = computerFor(settings.level, settings.seed);
    this.record = {
      format: RECORD_FORMAT,
      id: newRecordId(startedAt),
      version: SANDPIECE_VERSION,
      startedAt: startedAt.toISOString(),
      settings,
      decks,
      ...(computerList ? { computerList } : {}),
      commands: [],
      turns: this.match.state.turnNumber,
      result: null,
    };
  }

  /** The match as it stands. */
  get state(): Match['state'] {
    return this.match.state;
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
    this.playComputer(this.computer.choose(this.match, COMPUTER_SEAT));
    return true;
  }

  /**
   * The request for the computer's next move, for the page's bot workers to
   * answer (answerComputer), or null when it has none to make.
   */
  computerRequest(): BotRequest | null {
    if (!this.computerToMove() || legalMoves(this.match, COMPUTER_SEAT).length === 0) return null;
    return this.computer.request(this.match, COMPUTER_SEAT);
  }

  /** Plays the computer's move from the reply to computerRequest's request. */
  answerComputer(request: BotRequest, reply: BotReply): void {
    this.playComputer(this.computer.answer(this.match, request, reply));
  }

  private playComputer(choice: GameCommand) {
    const result = applyAndSettle(this.match, choice);
    if (result.refused) throw new Error(`The engine refused the computer's move ${JSON.stringify(choice)}: ${result.refused}`);
    this.advance(result.match, choice);
  }

  /**
   * The request for suggested plays at the player's decision now, a pro
   * request for the player's own seat built from its seat view and memory
   * only; null while the player has no choice to make.
   */
  suggestRequest(): BotRequest | null {
    // As the snapshot does, the player answers only once the computer has no move to make.
    const toMove = seatsToMove(this.match);
    if (this.finished || !toMove.includes(PLAYER_SEAT) || toMove.includes(COMPUTER_SEAT)) return null;
    if (legalMoves(this.match, PLAYER_SEAT).length === 0) return null;
    return botRequest(this.match, PLAYER_SEAT, 'pro', `suggest:${this.settings.seed}:${this.record.commands.length}`, {
      memory: this.playerMemory,
    });
  }

  /** The computer's likely deck types from what the player has seen. */
  coachTypes(): CoachTypes | null {
    return coachTypes(this.match, PLAYER_SEAT, this.playerMemory);
  }

  /** Applies a command from the player. Only commands for the player's seat are taken. */
  play(command: GameCommand): boolean {
    if (command.seat !== PLAYER_SEAT) {
      this.refusal = 'That move is not yours to make.';
      return false;
    }
    const result = applyAndSettle(this.match, command);
    if (result.refused) {
      this.refusal = result.refused;
      return false;
    }
    this.refusal = null;
    this.playerMemory.record(this.match, command);
    this.advance(result.match, command);
    return true;
  }

  snapshot(): Snapshot {
    return playerSnapshot(this.match, this.settings, this.refusal);
  }

  private advance(match: Match, command: GameCommand) {
    this.match = match;
    // The seat memory notes what the player sees at every position, as a
    // player at the table would, whether or not the panel is on.
    this.playerMemory.revealed(match, PLAYER_SEAT);
    this.record.commands.push(command);
    this.record.turns = match.state.turnNumber;
    this.record.result = resultOf(match);
  }
}

/** What the page receives: built from the player's view and the player's own moves only. */
export function playerSnapshot(match: Match, settings: GameSettings, refusal: string | null = null): Snapshot {
  return { settings, ...seatSnapshot(match, refusal) };
}

/**
 * The player's view and moves, for any mode the board plays. A replay asks
 * for no moves: it only shows positions, and listing them costs time.
 */
export function seatSnapshot(match: Match, refusal: string | null = null, { withMoves = true } = {}): BoardSnapshot {
  const toMove = seatsToMove(match);
  const computerToMove = toMove.includes(COMPUTER_SEAT);
  const view = playerView(match, PLAYER_SEAT);
  return {
    seat: PLAYER_SEAT,
    view: { ...view, logs: view.logs.map(ownLogLine) },
    // Jo-Ken-Po lets both seats act at once; the computer goes first so the
    // player never answers a position that is about to change.
    moves: withMoves && toMove.includes(PLAYER_SEAT) && !computerToMove ? legalMoves(match, PLAYER_SEAT) : [],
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
