// OP18-118 Monkey.D.Luffy, Character. What its printed text promises:
// - when played, its player sets up to 3 of their DON!! active, then one opposing
//   Character cannot be rested until the end of the opponent's next End Phase;
// - at the end of its player's turn, they may set one of their Water Seven cards active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const LUFFY = 'OP18-118';
const ICEBURG_LEADER = 'OP03-058'; // Water Seven Leader
const FRANKY = 'ST01-010'; // no Water Seven type

test('OP18-118 sets up to 3 DON!! active and stops an opposing Character from attacking on the next turn', () => {
  const engine = OnePieceTestEngine.create({ hand: [LUFFY], activeDon: 9, restedDon: 1 }, { character: [{ cardId: FRANKY, playedOnTurn: 0 }] });
  engine.play(LUFFY, 'south');

  const amount = engine.pendingDecision('effectSetActiveDon', 'south').steps[0];
  assert.equal(amount?.kind, 'chooseOption');
  if (amount?.kind !== 'chooseOption') return;
  assert.deepEqual(amount.options.map((o) => o.id), ['0', '1', '2', '3'], 'at most 3 DON!!');
  engine.resolveDecision('effectSetActiveDon', { optionId: '3' }, 'south');
  assert.equal(engine.getView('south').players.south.activeDon, 3);

  const franky = engine.findCardInZone('north', 'character', FRANKY);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [franky] }, 'south');
  engine.endTurn('south');

  const refused = engine.expectFailure({ type: 'declareAttack', seat: 'north', attackerId: franky, targetId: engine.leader('south') });
  assert.equal(refused.accepted, false, 'an attack would rest it');
});

test('OP18-118 sets a rested Water Seven card active at the end of its player\'s turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: ICEBURG_LEADER,
      character: [{ cardId: LUFFY, playedOnTurn: 0 }, { cardId: FRANKY, playedOnTurn: 0, rested: true }],
    },
    {},
  );
  engine.attack(LUFFY, engine.leader('north'), 'south');
  engine.endTurn('south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const luffy = engine.findCardInZone('south', 'character', LUFFY);
  const franky = engine.findCardInZone('south', 'character', FRANKY);
  assert.ok(pick.candidates.some((c) => c.ref.id === luffy));
  assert.ok(pick.candidates.some((c) => c.ref.id === engine.leader('south')), 'the Water Seven Leader counts');
  assert.equal(pick.candidates.some((c) => c.ref.id === franky), false, 'Franky has no Water Seven type');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [luffy] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.characters.find((c) => c?.cardId === LUFFY)?.rested, false);
  assert.equal(south.characters.find((c) => c?.cardId === FRANKY)?.rested, true);
});
