// Computer opponents for the board: the bots of src/bots, run in the game's
// own worker. The match goes no further than botRequest, which hands the bot
// its own seat's view and its legal moves only, so it cannot read the
// player's hand, deck or Life.
import type { EngineCommand } from '@tcg/op-engine';
import type { Match, Seat } from '../engine/adapter.ts';
import { decide } from '../bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../bots/host.ts';
import type { BotReply, BotRequest } from '../bots/protocol.ts';
import type { Level } from './protocol.ts';

export interface ComputerPlayer {
  readonly level: Level;
  choose(match: Match, seat: Seat): EngineCommand;
  /** The request for the seat's move, for a page that asks its own bot workers. */
  request(match: Match, seat: Seat): BotRequest;
  /** The command a reply to request's request stands for, checked against its moves. */
  answer(match: Match, request: BotRequest, reply: BotReply): EngineCommand;
}

export const LEVELS: readonly { id: Level; name: string; description: string }[] = [
  { id: 'easy', name: 'Easy', description: 'Attacks hard, now and then at random.' },
  { id: 'medium', name: 'Medium', description: 'Plays by fixed rules.' },
  { id: 'hard', name: 'Hard', description: 'Plans its turn. Up to 10 seconds a move.' },
  { id: 'pro', name: 'Pro', description: 'Plans your next turn too. Up to 30 seconds a move.' },
];

/** The computer for a level, seeded so the same game replays the same way. */
export function computerFor(level: Level, seed: string): ComputerPlayer {
  const memory = new BotMemory();
  let move = 0;
  const player: ComputerPlayer = {
    level,
    request(match, seat) {
      return botRequest(match, seat, level, `computer:${level}:${seed}:${move++}`, { memory });
    },
    answer(match, request, reply) {
      const checked = checkDecision(reply.decision, request.moves);
      if (!checked.ok) throw new Error(`The ${level} computer chose a move it may not make: ${checked.reason}`);
      memory.record(match, checked.command, reply.plan);
      return checked.command;
    },
    choose(match, seat) {
      const request = player.request(match, seat);
      return player.answer(match, request, decide(request));
    },
  };
  return player;
}
