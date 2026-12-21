// EB05-056 Nico Olvia, Character. What its printed text promises:
// - when played, her player may trash 1 card that has a [Trigger] from hand;
//   if they do and their Leader is Nico Robin, they draw 2 cards;
// - her [Trigger] plays her.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const OLVIA = 'EB05-056';
const ROBIN_LEADER = 'OP09-062';
const KAMAKIRI = 'OP06-102'; // has a [Trigger]
const BRAHAM = 'OP06-111'; // has a [Trigger]
const BOBBIN = 'OP03-103'; // no [Trigger]
const ULTI = 'EB05-032';
const CROCUS = 'EB01-041';
const HIGUMA = 'OP13-013';

function playOlviaAndPayWithKamakiri(leaderCardId?: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, hand: [OLVIA, KAMAKIRI, BRAHAM, BOBBIN], activeDon: 1, deck: [CROCUS, HIGUMA, HIGUMA] },
    {},
  );
  engine.asSouth().play(OLVIA);
  engine.asSouth().acceptOptional();

  const payment = engine.pendingDecision('effectCostTrashFromHand', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [KAMAKIRI, BRAHAM].sort(), 'Bobbin has no [Trigger]');
  engine.exec({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: payment.id,
    selectedIds: [engine.findCardInZone('south', 'hand', KAMAKIRI)],
  });
  return engine.getView('south').players.south;
}

test('EB05-056 trashes a [Trigger] card to draw 2 under a Nico Robin Leader', () => {
  const south = playOlviaAndPayWithKamakiri(ROBIN_LEADER);
  assert.ok(south.trash.some((c) => c.cardId === KAMAKIRI));
  assert.deepEqual(south.hand.map((c) => c.cardId).sort(), [BRAHAM, BOBBIN, CROCUS, HIGUMA].sort());
  assert.equal(south.deckCount, 1);
});

test('EB05-056 draws nothing under another Leader', () => {
  const south = playOlviaAndPayWithKamakiri();
  assert.deepEqual(south.hand.map((c) => c.cardId).sort(), [BRAHAM, BOBBIN].sort());
  assert.equal(south.deckCount, 3);
});

test('EB05-056 [Trigger] plays Olvia', () => {
  const engine = OnePieceTestEngine.create(
    { life: [OLVIA, HIGUMA] },
    { character: [{ cardId: ULTI, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(ULTI, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  assert.ok(engine.getView('south').players.south.characters.some((c) => c?.cardId === OLVIA));
});
