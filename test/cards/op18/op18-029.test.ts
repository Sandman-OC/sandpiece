// OP18-029 Tony Tony.Chopper. What its printed text promises:
// - Rush;
// - once per turn when it attacks, up to 3 rested DON!! are given to its
//   player's Leader and it is set active; then it does not become active in
//   its player's next Refresh Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const CHOPPER = 'OP18-029';

function chopper(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === CHOPPER);
}

test('OP18-029 attacks the turn it is played, then gives 3 rested DON!! to the Leader and stands back up once per turn', () => {
  const engine = OnePieceTestEngine.create({ hand: [CHOPPER], activeDon: 10 }, { life: 5 });
  engine.play(CHOPPER, 'south');
  const id = engine.findCardInZone('south', 'character', CHOPPER);
  assert.equal(engine.getView('south').players.south.restedDon, 9);

  engine.declareAttack(id, engine.leader('north'), 'south');
  const count = engine.pendingDecision('effectGiveDonCount', 'south').steps[0];
  if (count?.kind !== 'chooseOption') assert.fail(`expected a count choice, got ${count?.kind}`);
  assert.deepEqual(count.options.map((o) => o.id), ['0', '1', '2', '3'], 'at most 3 DON!! may be given');
  engine.chooseAmount(3, 'south');
  let south = engine.getView('south').players.south;
  assert.equal(south.leader.attachedDon, 3, 'three rested DON!! went to the Leader');
  assert.equal(south.restedDon, 6);
  assert.equal(south.activeDon, 1, 'the active DON!! was not used');
  assert.equal(chopper(engine)?.rested, false, 'set active after attacking');

  engine.declareAttack(id, engine.leader('north'), 'south');
  south = engine.getView('south').players.south;
  assert.equal(south.leader.attachedDon, 3, 'no second gift in the same turn');
  assert.equal(chopper(engine)?.rested, true);

  engine.endTurn('south');
  engine.endTurn('north');
  assert.equal(engine.getView('south').activeSeat, 'south');
  assert.equal(chopper(engine)?.rested, true, 'it stays rested through its next Refresh Phase');
  assert.equal(engine.getView('south').players.south.leader.rested, false, 'the rest of the board refreshed');
});
