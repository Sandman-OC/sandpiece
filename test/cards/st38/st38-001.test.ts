// ST38-001 Mr.0(Crocodile), Leader. What its printed text promises:
// - when it attacks, its player may trash a card from hand to draw one;
// - once per turn, as an Activate: Main, its player may K.O. one of their own
//   Characters whose types include Baroque Works with base cost 3 or more, to draw one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LEADER = 'ST38-001';
const WEDNESDAY = 'ST38-002'; // Baroque Works, base cost 5, no effect
const CROCODILE = 'OP02-053'; // Baroque Works, base cost 5, no effect
const MR1 = 'OP01-083'; // Baroque Works, base cost 2

function south(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south;
}

test('ST38-001 K.O.s a Baroque Works Character of base cost 3 or more to draw 1, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: LEADER,
      character: [
        { cardId: WEDNESDAY, playedOnTurn: 0 },
        { cardId: CROCODILE, playedOnTurn: 0 },
        { cardId: MR1, playedOnTurn: 0 },
      ],
      hand: 1,
      deck: 10,
    },
    {},
  );
  const wednesday = engine.findCardInZone('south', 'character', WEDNESDAY);
  const crocodile = engine.findCardInZone('south', 'character', CROCODILE);
  const mr1 = engine.findCardInZone('south', 'character', MR1);
  const handBefore = south(engine).hand.length;

  engine.activateMain(engine.leader('south'), 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0]?.steps[0];
  assert.equal(payment?.kind, 'payCost');
  if (payment?.kind !== 'payCost') return;
  const offered = payment.candidates.map((c) => c.ref.id);
  assert.deepEqual(new Set(offered), new Set([wednesday, crocodile]), 'the base cost 2 Mr.1 is not offered');
  assert.ok(!offered.includes(mr1));
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: engine.getView('south').decisions[0]!.id, selectedIds: [wednesday] });

  assert.equal(south(engine).hand.length, handBefore + 1, 'draws 1');
  assert.ok(south(engine).trash.some((c) => c.cardId === WEDNESDAY), 'Ms. Wednesday was K.O.d');
  assert.ok(south(engine).characters.some((c) => c?.cardId === MR1), 'Mr.1 stays');

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.leader('south'),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('ST38-001 may trash a card from hand when attacking to draw 1', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: LEADER, hand: 2, deck: 10 },
    {},
    { turnNumber: 3 },
  );
  const handBefore = south(engine).hand.length;
  const trashBefore = south(engine).trash.length;

  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  engine.acceptLeadingOptional('south');
  const payment = engine.getView('south').decisions[0];
  assert.ok(payment, 'the hand trash is asked for');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: payment.id, selectedIds: [step.candidates[0]!.ref.id] });

  assert.equal(south(engine).trash.length, trashBefore + 1, 'one card trashed from hand');
  assert.equal(south(engine).hand.length, handBefore, 'one trashed, one drawn');
});
