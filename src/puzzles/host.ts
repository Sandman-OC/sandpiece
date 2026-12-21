// One lethal puzzle being played. The player makes their moves; whenever the
// opponent must answer (a block, a counter, a [Trigger]), the solver picks
// the answer that leaves the player the fewest winning lines. The engine
// alone decides the game: winning it this turn solves the puzzle, and the
// turn ending first fails it.
import {
  applyMove,
  isFinished,
  legalMoves,
  seatsToMove,
  type GameCommand,
  type Match,
} from '../engine/adapter.ts';
import { seatSnapshot } from '../game/host.ts';
import type { BoardSnapshot } from '../game/protocol.ts';
import type { LethalPuzzleSpec } from '../mods/api.ts';
import { describeLine, type DescribedStep } from './describe.ts';
import { DEFENDER, PLAYER, puzzleMatch } from './position.ts';
import { LethalSolver, settle } from './solver.ts';

export type PuzzleStatus = 'playing' | 'solved' | 'failed';

export interface PuzzleSnapshot extends BoardSnapshot {
  status: PuzzleStatus;
}

// How many of the player's remaining lines the opponent's answers weigh: an
// answer that leaves none always wins out, then the one leaving fewest of
// up to this many.
const DEFENCE_CAP = 2;

export class PuzzleHost {
  readonly puzzle: LethalPuzzleSpec;
  private readonly start: Match;
  private match: Match;
  private readonly solver: LethalSolver;
  private refusal: string | null = null;

  constructor(puzzle: LethalPuzzleSpec) {
    this.puzzle = puzzle;
    this.start = puzzleMatch(puzzle);
    this.match = settle(this.start);
    this.solver = new LethalSolver(this.start, PLAYER);
  }

  /** The match as it stands; only code that may see both seats reads it, such as a check playing a bot. */
  get current(): Match {
    return this.match;
  }

  get status(): PuzzleStatus {
    if (isFinished(this.match)) return this.match.state.winner === PLAYER ? 'solved' : 'failed';
    const s = this.match.state;
    return s.turnNumber === this.start.state.turnNumber && s.activeSeat === PLAYER ? 'playing' : 'failed';
  }

  /** True when the opponent has an answer to make now. */
  opponentToMove(): boolean {
    return this.status === 'playing' && seatsToMove(this.match).includes(DEFENDER);
  }

  /** Makes the opponent's best answer. Returns false when it had none to make. */
  stepOpponent(): boolean {
    if (!this.opponentToMove()) return false;
    const best = this.solver.bestDefence(this.match, DEFENCE_CAP);
    // The solver lists multi-card picks without asking the engine first;
    // one the engine refuses gives way to the board's own first answer.
    const candidates = [best?.command, legalMoves(this.match, DEFENDER)[0]?.command].filter((c) => c !== undefined);
    for (const command of candidates) {
      const result = applyMove(this.match, command);
      if (result.accepted) {
        this.match = settle(result.match);
        return true;
      }
    }
    throw new Error('The engine refused every answer the opponent had.');
  }

  play(command: GameCommand): boolean {
    if (command.seat !== PLAYER) {
      this.refusal = 'That move is not yours to make.';
      return false;
    }
    if (this.status !== 'playing') {
      this.refusal = 'This puzzle is over; start it again to try another line.';
      return false;
    }
    const result = applyMove(this.match, command);
    if (!result.accepted) {
      this.refusal = result.reason ?? 'The engine refused that move.';
      return false;
    }
    this.refusal = null;
    this.match = settle(result.match);
    return true;
  }

  /** A winning line from the start, against the opponent's best answers. */
  answer(): DescribedStep[] {
    return describeLine(this.solver.line(this.start) ?? []);
  }

  snapshot(): PuzzleSnapshot {
    const board = seatSnapshot(this.match, this.refusal);
    const playing = this.status === 'playing';
    return {
      ...board,
      // Ending the turn is listed like any move: it fails the puzzle.
      moves: playing ? board.moves : [],
      computerToMove: this.opponentToMove(),
      status: this.status,
    };
  }
}
