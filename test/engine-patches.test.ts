// The engine defects scripts/engine-patches.mjs fixes, each played through
// the adapter as the board and the computer play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { produce } from 'immer';
import type { MatchState } from '@tcg/op-engine';
import { getCard } from '@tcg/op-cards-runtime';
import { applyMove, legalMoves } from '../src/engine/adapter.ts';
import { continuousCostFingerprint } from '../vendor/tcg-engines/submodules/one-piece/packages/engine/src/engine/continuous-cost.ts';
import { thatchPosition } from './thatch-position.ts';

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
// the boards thatch-position.ts builds and 8 active DON!!. South's Sanji (OP17-082) gains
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

/** How many times the engine works out its continuous-cost fingerprint of the game while running work. */
function fingerprintsWorkedOut(work: () => void): number {
  const isFrozen = Object.isFrozen;
  let count = 0;
  // Working out a fingerprint asks whether the game itself is frozen, to
  // know whether it may keep the result (engine/continuous-cost.ts). Immer
  // asks too, a few times a command, while it freezes the game it publishes.
  Object.isFrozen = ((value: unknown) => {
    if (value && typeof value === 'object' && 'eventHistory' in value && 'cards' in value) count++;
    return isFrozen(value);
  }) as typeof Object.isFrozen;
  try {
    work();
  } finally {
    Object.isFrozen = isFrozen;
  }
  return count;
}

// Source: the approved plan for a stronger Pro found one continuous-cost
// check taking 64% of a bot search's time. Working out base powers for one
// settling pass read every card's settled power, and each read worked out
// the whole game's fingerprint again, so one pass alone made one per card.
// The fix keeps the fingerprint for that pass: declaring the attack below
// worked out 142 fingerprints of this 40-card game without it and 25 with it.
test('declaring an attack where costs and powers read each other works out the fingerprint fewer times than the game has cards', () => {
  const match = thatchPosition();
  const attack = legalMoves(match, 'north').find((m) => m.label === 'Attack with Trafalgar Law at the Leader');
  assert.ok(attack, "Trafalgar Law's attack is offered");
  let accepted = false;
  const fingerprints = fingerprintsWorkedOut(() => {
    accepted = applyMove(match, attack.command).accepted;
  });
  assert.equal(accepted, true);
  const cards = Object.keys(match.state.cards).length;
  assert.ok(fingerprints < cards, `the engine worked out ${fingerprints} fingerprints for ${cards} cards`);
});

/**
 * The pinned engine's own fingerprint, which scripts/engine-patches.mjs
 * replaces with a faster way to the same text: JSON of the cost inputs, then
 * of the permanent effects of the cards in play or in hand.
 */
function pinnedFingerprint(state: MatchState): string {
  const inputs = JSON.stringify({
    cards: state.cards,
    players: state.players,
    modifiers: state.modifiers,
    activeSeat: state.activeSeat,
    turnNumber: state.turnNumber,
    phase: state.phase,
    battle: state.battle,
    koHistory: state.eventHistory.filter((event) => event.type === 'characterKod'),
  });
  const live = new Set(
    Object.values(state.cards)
      .filter((card) => ['leader', 'character', 'stage', 'hand'].includes(card.zone))
      .map((card) => card.cardId),
  );
  return inputs + JSON.stringify([...live].map((id) => [id, getCard(id).effects?.permanentEffects]));
}

// Source: the follow-up asking for this speed-up, which doubted that a
// fingerprint could be kept within a command, since the command's own
// writes change cost inputs. The engine keeps settled costs only while the
// fingerprint matches, and saved games hold it, so it must be the engine's
// own text at every read: of a position edited in place before it is frozen
// (as Pro's sampled positions are), of a command's draft before and after
// each write, and of the position the command publishes.
test("the cost fingerprint is the engine's own text at every read, a command's own writes included", () => {
  const edited = thatchPosition().state;
  const character = Object.values(edited.cards).find((card) => card.controller === 'north' && card.zone === 'character')!;
  const thatch = Object.values(edited.cards).find((card) => card.cardId === 'OP16-005')!;
  assert.equal(continuousCostFingerprint(edited), pinnedFingerprint(edited), 'a position as built');
  edited.cards[character.instanceId]!.attachedDon += 1;
  assert.equal(continuousCostFingerprint(edited), pinnedFingerprint(edited), 'the same position edited in place');

  const attach = legalMoves(thatchPosition(), 'north').find((m) => m.label.startsWith('Attach'));
  assert.ok(attach, 'attaching DON!! is offered');
  const published = applyMove(thatchPosition(), attach.command).match.state;
  assert.ok(Object.isFrozen(published.cards), 'a played position is frozen');
  const fingerprint = pinnedFingerprint(published);
  assert.equal(continuousCostFingerprint(published), fingerprint, 'a played position');
  assert.equal(continuousCostFingerprint(published), fingerprint, 'a played position read again');

  let afterWrites = '';
  const next = produce(published, (draft) => {
    const before = continuousCostFingerprint(draft);
    assert.equal(before, fingerprint, 'a draft before any write');
    draft.cards[character.instanceId]!.attachedDon += 1;
    const afterDon = continuousCostFingerprint(draft);
    assert.equal(afterDon, pinnedFingerprint(draft), 'a draft after attaching DON!!');
    assert.notEqual(afterDon, before, 'attaching DON!! changes the fingerprint');
    draft.cards[thatch.instanceId]!.zone = 'character';
    afterWrites = continuousCostFingerprint(draft);
    assert.equal(afterWrites, pinnedFingerprint(draft), 'a draft after moving Thatch to the field');
    assert.notEqual(afterWrites, afterDon, 'moving Thatch changes the fingerprint');
  });
  assert.equal(continuousCostFingerprint(next), afterWrites, 'the published position matches its draft');
  assert.equal(continuousCostFingerprint(published), fingerprint, 'the position before the command is unchanged');
});
