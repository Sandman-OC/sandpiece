// The engine defects scripts/engine-patches.mjs fixes, each played through
// the adapter as the board and the computer play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';

interface Played {
  ms: number;
  accepted: boolean;
  onField: boolean;
}

// Long enough for a slow computer; unpatched, the play ran for minutes.
const PLAY_DEADLINE_MS = 10_000;

function playThatchInWorker(): Promise<Played> {
  const worker = new Worker(new URL('./thatch-play.worker.ts', import.meta.url));
  return new Promise<Played>((resolve, reject) => {
    let deadline: NodeJS.Timeout | undefined;
    const fail = (error: Error) => {
      clearTimeout(deadline);
      void worker.terminate();
      reject(error);
    };
    worker.on('error', fail);
    worker.on('exit', (code) => fail(new Error(`The worker stopped with code ${code} before Thatch was played.`)));
    worker.on('message', (message: { type: 'ready' } | ({ type: 'played' } & Played)) => {
      if (message.type === 'ready') {
        deadline = setTimeout(() => fail(new Error(`Playing Thatch did not return within ${PLAY_DEADLINE_MS} ms.`)), PLAY_DEADLINE_MS);
        return;
      }
      clearTimeout(deadline);
      void worker.terminate();
      resolve(message);
    });
  });
}

// Source: in the computer opponents' 500-game legality run, playing Thatch
// (OP16-005) never returned in a position from turn 8, North to move, with
// the boards thatch-play.worker.ts builds and 8 active DON!!. South's Sanji (OP17-082) gains
// power while a Character of cost 12 or more is out, and Thatch's cost in
// hand falls while its player has a Whitebeard Pirates Character with 8000
// power or more. Before the fix the engine's power and cost lookups started
// each other again for every card on the field, and the play ran for over
// five minutes without returning.
// The goal set for the fix: the play returns within a second.
test('playing Thatch beside Sanji returns within a second', async () => {
  const played = await playThatchInWorker();
  assert.equal(played.accepted, true);
  assert.equal(played.onField, true, 'Thatch is on the field');
  assert.ok(played.ms < 1000, `the play took ${Math.round(played.ms)} ms`);
});
