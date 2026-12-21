// The position from the computer opponents' 500-game legality run where
// playing Thatch (OP16-005) never returned: turn 8, North to move with 8
// active DON!!, Thatch in hand. South's Sanji (OP17-082) gains power while
// a Character of cost 12 or more is out, and Thatch's cost in hand falls
// while its player has a Whitebeard Pirates Character with 8000 power or
// more, so every cost and power read here reads the others.
import { createTestMatchState } from '@tcg/op-engine';
import type { Match } from '../src/engine/adapter.ts';

export function thatchPosition(): Match {
  const state = createTestMatchState(
    { leaderCardId: 'OP13-079', character: ['OP17-082', 'ST14-004', 'OP10-085', 'OP04-081'] },
    {
      leaderCardId: 'OP14-001',
      character: ['ST15-003', 'OP02-009', 'OP09-003', 'OP18-012'],
      hand: ['OP16-005'],
      activeDon: 8,
    },
    { activeSeat: 'north', turnNumber: 8, seed: 'thatch' },
  );
  return { state };
}
