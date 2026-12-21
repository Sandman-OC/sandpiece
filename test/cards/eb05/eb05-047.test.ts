// EB05-047 Ripley, Character. What its printed text promises:
// - Ripley's cost counts 12 higher while she is on the field;
// - when played, its player may trash 1 card from hand to play up to 1
//   Character of cost 2 or less from their trash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const RIPLEY = 'EB05-047'; // printed cost 4
const ULTI = 'EB05-032'; // cost 4
const HIGUMA = 'OP13-013'; // cost 1
const CROCUS = 'EB01-041'; // cost 6
const ICE_AGE = 'OP02-117'; // an Event of cost 1

test('EB05-047 costs 16 on the field and trashes a card to play a cost 2 or less Character from trash', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [RIPLEY, ULTI], trash: [HIGUMA, CROCUS, ICE_AGE], activeDon: 4 },
    {},
  );
  engine.asSouth().play(RIPLEY);
  const ripley = () => engine.getView('south').players.south.characters.find((c) => c?.cardId === RIPLEY);
  assert.equal(ripley()?.cost, 16, 'printed 4 plus 12');

  // Ulti is the only card left in hand, so accepting trashes it.
  engine.asSouth().acceptOptional();
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === ULTI), 'Ulti paid the cost');

  const step = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (step?.kind !== 'selectEntity') assert.fail(`expected a play choice, got ${step?.kind}`);
  const offered = step.candidates.filter((c) => c.legal).map((c) => engine.getState().cards[c.ref.id]!.cardId);
  assert.deepEqual(offered, [HIGUMA], 'not the cost 6 Crocus, the just-trashed cost 4 Ulti or the Event');
  engine.asSouth().choosePlay(step.candidates[0]!.ref.id);

  const south = engine.getView('south').players.south;
  assert.deepEqual(south.characters.flatMap((c) => (c ? [c.cardId] : [])).sort(), [HIGUMA, RIPLEY].sort());
  assert.deepEqual(south.trash.map((c) => c.cardId).sort(), [CROCUS, ICE_AGE, ULTI].sort());
  assert.equal(south.hand.length, 0);
});
