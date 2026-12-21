// Plays Thatch (OP16-005) in the position engine-patches.test.ts describes,
// off the test's own thread so the test can stop a play that never returns.
// It posts 'ready' once the position is built and the moves are listed, then
// how long the play took and where Thatch went.
import { parentPort } from 'node:worker_threads';
import { createTestMatchState } from '@tcg/op-engine';
import { applyMove, legalMoves, type Match } from '../src/engine/adapter.ts';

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
const match: Match = { state };
const thatch = state.players.north.hand[0]!;
const play = legalMoves(match, 'north').find((m) => m.command.type === 'playCard' && m.command.instanceId === thatch);
if (!play) throw new Error('Playing Thatch is not offered.');
parentPort!.postMessage({ type: 'ready' });
const start = performance.now();
const result = applyMove(match, play);
const ms = performance.now() - start;
parentPort!.postMessage({
  type: 'played',
  ms,
  accepted: result.accepted,
  onField: result.match.state.players.north.characterArea.includes(thatch),
});
