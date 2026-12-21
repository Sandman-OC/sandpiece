// EB05-049 Special Hollow, Event. What its printed text promises:
// - Main: its player may K.O. 1 of their own Thriller Bark Pirates Characters to
//   give up to 1 opposing Character -3 cost for the turn;
// - Counter: they may K.O. 1 of their own Thriller Bark Pirates Characters to
//   give up to 1 of their Leader or Characters +4000 power for the battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const HOLLOW = 'EB05-049';
const LOLA = 'OP06-094'; // Thriller Bark Pirates
const MORIA = 'OP02-054'; // Thriller Bark Pirates
const HIGUMA = 'OP13-013'; // not Thriller Bark Pirates
const CROCUS = 'EB01-041'; // 8000 power, cost 6

test('EB05-049 Main K.O.s a Thriller Bark Pirates Character to give an opposing Character -3 cost', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [HOLLOW], character: [LOLA, MORIA, HIGUMA], activeDon: 1 },
    { character: [CROCUS] },
  );
  engine.asSouth().play(HOLLOW);
  engine.asSouth().acceptOptional();

  const payment = engine.pendingDecision('effectCostKoCharacter', 'south');
  const step = payment.steps[0];
  if (step?.kind !== 'payCost') assert.fail(`expected a cost payment, got ${step?.kind}`);
  const offered = step.candidates.map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered.sort(), [LOLA, MORIA].sort(), 'Higuma is not Thriller Bark Pirates');
  engine.exec({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: payment.id,
    selectedIds: [engine.findCardInZone('south', 'character', LOLA)],
  });

  engine.asSouth().chooseTargets(CROCUS);
  const crocus = () => engine.getView('north').players.north.characters.find((c) => c?.cardId === CROCUS);
  assert.equal(crocus()?.cost, 3, 'cost 6 less 3');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === LOLA), 'Lola was K.O.d');
  engine.asSouth().endTurn();
  assert.equal(crocus()?.cost, 6, 'only for the turn');
});

test('EB05-049 Counter K.O.s a Thriller Bark Pirates Character for +4000, enough to stop an 8000 attack', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [HOLLOW], character: [LOLA, HIGUMA], activeDon: 1 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, engine.leader('south'));
  engine.asSouth().chooseCounter(HOLLOW);
  // Lola is the only Thriller Bark Pirates Character, so accepting K.O.s her.
  engine.asSouth().acceptOptional();
  engine.asSouth().chooseTargets(engine.leader('south'));

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === LOLA), 'Lola paid the cost');
  assert.ok(south.characters.some((c) => c?.cardId === HIGUMA), 'Higuma stays');
  assert.equal(south.lifeCount, 4, '9000 beats 8000, no Life lost');
  assert.equal(south.leader.power, 5000, 'the boost lasts only for the battle');
});

test('EB05-049 Counter cannot be paid without a Thriller Bark Pirates Character', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [HOLLOW], character: [HIGUMA], activeDon: 1 },
    { character: [{ cardId: CROCUS, playedOnTurn: 0 }] },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(CROCUS, engine.leader('south'));
  engine.asSouth().chooseCounter(HOLLOW);
  assert.equal(engine.hasPendingChoice('south'), false, 'the K.O. cost is not offered');

  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.cardId === HIGUMA), 'Higuma is not K.O.d');
  assert.equal(south.lifeCount, 3, 'no boost, the 8000 attack gets through');
});
