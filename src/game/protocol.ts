// What passes between the page and the game worker. The worker holds the
// whole match; the page only ever receives a Snapshot, which is built from
// the player's own view of it.
import type { PlayerView } from '@tcg/op-engine';
import type { GameCommand, Move, Seat } from '../engine/adapter.ts';
import type { BotLevel } from '../bots/protocol.ts';
import type { FieldChoice } from '../field/deal.ts';
import type { GameRecord } from '../replay/record.ts';
import type { Coach } from './coach.ts';

/**
 * A deck to play: one of TCG Engines' ready-made decks, a deck built from the
 * pool for a Leader, a list from the deck builder (a starter deck or a saved
 * deck), carried whole so a restart replays it even if it is edited, or one
 * of a Leader's tournament lists, dealt from the seed (src/field/deal.ts).
 */
export type DeckChoice =
  | { kind: 'ready'; id: string }
  | { kind: 'leader'; leaderId: string }
  | { kind: 'list'; id: string; name: string; leader: string; main: string[] }
  | ({ kind: 'field' } & FieldChoice);

export type Level = BotLevel;

export interface GameSettings {
  seed: string;
  player: DeckChoice;
  computer: DeckChoice;
  level: Level;
  /** Whether the player takes the first turn or the second. */
  order: 'first' | 'second';
  /** Whether the Suggestions panel starts on; the board's switch changes it during the game. */
  suggestions?: boolean;
}

/** What the board draws: one seat's view and moves. */
export interface BoardSnapshot {
  seat: Seat;
  view: PlayerView;
  /** The player's legal moves now; empty while the computer is to move. */
  moves: Move[];
  /** True while the other seat has a move to make. */
  computerToMove: boolean;
  /** How many turns each seat has begun; 1 on a seat's own first turn. */
  turnsStarted: Record<Seat, number>;
  /** Why the engine refused the player's last command, until the next one. */
  refusal: string | null;
  /** Each battle whose powers were compared, by the battle id its log lines carry. */
  battles: Record<string, BattleOutcome>;
}

/** Both sides' power when a battle's powers were compared, and what came of it. */
export interface BattleOutcome {
  attackPower: number;
  defensePower: number;
  result: 'hit' | 'ko' | 'blocked' | 'no_damage';
}

export interface Snapshot extends BoardSnapshot {
  settings: GameSettings;
}

export type ToWorker =
  /**
   * botPorts: one message port to each bot worker the page started for a
   * pro game. With two or more the game worker splits pro's search across
   * them; otherwise it searches itself. The page starts the bot workers
   * because Safari cannot start a worker inside a worker (WebKit bug
   * 322883), and the requests go through the ports, so the computer's view
   * never reaches the page.
   */
  | { type: 'start'; settings: GameSettings; pace: number; botPorts?: MessagePort[] }
  | { type: 'play'; command: GameCommand }
  /**
   * Turns the Suggestions panel on or off. botPorts: the bot workers the page
   * started for it, when the game began without any.
   */
  | { type: 'suggestions'; on: boolean; botPorts?: MessagePort[] }
  /**
   * One of the bot workers serving only the Suggestions panel stopped: the
   * panel shows the message until new workers come with the panel turned on
   * again, and the game plays on.
   */
  | { type: 'suggestionsFailed'; message: string };

export type FromWorker =
  | { type: 'snapshot'; snapshot: Snapshot }
  /** The game's record so far, sent with every snapshot so the page can save it. */
  | { type: 'record'; record: GameRecord }
  /** What the Suggestions panel shows, after each snapshot while it is on and as the search goes; null when it is off. */
  | { type: 'coach'; coach: Coach | null }
  | { type: 'error'; message: string };
