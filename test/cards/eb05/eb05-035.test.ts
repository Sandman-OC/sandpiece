// EB05-035 Speed, Character. What its printed text promises: when played, its
// player may return 1 DON!! from their field to look at the top 5 of their
// deck, add up to 2 SMILE cards from them to hand and put the rest at the
// bottom, then play up to 2 SMILE Characters of 5000 power or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SPEED = 'EB05-035';
const FOURTRICKS = 'EB01-025'; // SMILE, 5000 power
const BABANUKI = 'OP01-107'; // SMILE, 7000 power
const DOBON = 'OP02-080'; // SMILE, 4000 power
const HIGUMA = 'OP13-013'; // not SMILE

function pendingOptions(engine: OnePieceTestEngine): string[] {
  const prompt = engine.getState().promptQueue.find((p) => p.status === 'pending');
  return prompt?.kind === 'choice' ? prompt.options.map((o) => o.id) : [];
}

function candidates(engine: OnePieceTestEngine, intent: Parameters<OnePieceTestEngine['pendingDecision']>[0]) {
  const step = engine.pendingDecision(intent, 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a card choice, got ${step?.kind}`);
  const state = engine.getState();
  return step.candidates.filter((c) => c.legal).map((c) => state.cards[c.ref.id]!.cardId);
}

test('EB05-035 returns 1 DON!!, adds 2 SMILE cards from the top 5 and plays SMILE Characters of 5000 power or less', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [SPEED, DOBON],
      deck: [FOURTRICKS, HIGUMA, BABANUKI, HIGUMA, HIGUMA, HIGUMA],
      activeDon: 7,
    },
    {},
  );
  engine.asSouth().play(SPEED);
  engine.asSouth().acceptOptional();
  engine.resolveDecision('effectCostReturnDon', { selectedIds: ['rested-don:0'] }, 'south');
  assert.equal(engine.getView('south').players.south.donDeckCount, 11, 'one DON!! returned');

  assert.deepEqual(candidates(engine, 'effectSearchSelection').sort(), [BABANUKI, FOURTRICKS].sort(), 'only SMILE cards can be taken');
  engine.asSouth().chooseSearch(FOURTRICKS, BABANUKI);
  engine.resolveDecision('effectSearchRemainderOrder', { selectedIds: pendingOptions(engine) }, 'south');

  assert.deepEqual(candidates(engine, 'effectPlaySelection').sort(), [DOBON, FOURTRICKS].sort(), 'the 7000 power Babanuki cannot be played');
  engine.asSouth().choosePlay(FOURTRICKS, DOBON);

  const south = engine.getView('south').players.south;
  const onField = south.characters.flatMap((c) => (c ? [c.cardId] : []));
  assert.deepEqual(onField.sort(), [DOBON, FOURTRICKS, SPEED].sort());
  assert.deepEqual(south.hand.map((c) => c.cardId), [BABANUKI]);
  assert.equal(south.deckCount, 4, 'three looked-at cards went back under the one left');
});
