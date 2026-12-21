// Computer opponents for the board: the bots of src/bots, run in the game's
// own worker. The match goes no further than botRequest, which hands the bot
// its own seat's view and its legal moves only, so it cannot read the
// player's hand, deck or Life.
import type { EngineCommand } from '@tcg/op-engine';
import type { Match, Seat } from '../engine/adapter.ts';
import { decide } from '../bots/decide.ts';
import { BotMemory, botRequest, checkDecision } from '../bots/host.ts';
import type { Level } from './protocol.ts';

export interface ComputerPlayer {
  readonly level: Level;
  choose(match: Match, seat: Seat): EngineCommand;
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
  return {
    level,
    choose(match, seat) {
      const request = botRequest(match, seat, level, `computer:${level}:${seed}:${move++}`, { memory });
      const reply = decide(request);
      const checked = checkDecision(reply.decision, request.moves);
      if (!checked.ok) throw new Error(`The ${level} computer chose a move it may not make: ${checked.reason}`);
      memory.record(match, checked.command, reply.plan);
      return checked.command;
    },
  };
}
