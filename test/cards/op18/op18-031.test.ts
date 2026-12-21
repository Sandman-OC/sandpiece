// OP18-031 Nico Robin. What its printed text promises:
// - during the opponent's turn, when one of its player's Characters would be
//   removed from the field by an opposing effect, its player may rest this
//   Robin instead;
// - at the end of its player's turn, up to 1 of their Water Seven type cards
//   and up to 1 of their DON!! are set active.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ROBIN = 'OP18-031';
const MOMOO = 'OP03-035'; // 4000 power, not Water Seven
const KIWI_MOZU = 'OP03-061'; // Water Seven
const KO_EVENT = 'OP06-019'; // Main: K.O. a Character with 5000 power or less; Trigger: with 4000 or less

function robin(engine: OnePieceTestEngine) {
  return engine.getView('south').players.south.characters.find((c) => c?.cardId === ROBIN);
}

test('OP18-031 rests itself on the opponent turn to keep a Character an opposing effect would K.O.', () => {
  const engine = OnePieceTestEngine.create(
    { character: [ROBIN, MOMOO] },
    { hand: [KO_EVENT], activeDon: 3 },
    { activeSeat: 'north' },
  );
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  engine.play(KO_EVENT, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'north');
  engine.resolveDecision('effectKoReplacement', { optionId: 'yes' }, 'south');
  const south = engine.getView('south').players.south;
  assert.ok(south.characters.some((c) => c?.instanceId === momoo), 'Momoo stays');
  assert.equal(robin(engine)?.rested, true, 'Robin was rested instead');
});

test('OP18-031 offers nothing against an opposing effect on its own player turn', () => {
  const engine = OnePieceTestEngine.create({ character: [ROBIN, MOMOO] }, { life: [KO_EVENT] });
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  engine.declareAttack(engine.leader('south'), engine.leader('north'), 'south');
  engine.resolveDecision('lifeTrigger', { optionId: 'activate' }, 'north');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'north');
  assert.equal(engine.hasPendingChoice('south'), false, 'no replacement is offered');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.instanceId === momoo));
  assert.equal(robin(engine)?.rested, false);
});

test('OP18-031 sets 1 Water Seven card and 1 DON!! active at the end of its player turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      character: [ROBIN, { cardId: KIWI_MOZU, rested: true }, { cardId: MOMOO, rested: true }],
      restedDon: 3,
    },
    {},
  );
  const kiwi = engine.findCardInZone('south', 'character', KIWI_MOZU);
  engine.endTurn('south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(kiwi));
  assert.ok(!offered.includes(engine.findCardInZone('south', 'character', MOMOO)), 'Momoo is not Water Seven');
  assert.ok(!offered.includes(engine.leader('south')), 'the default Leader is not Water Seven');
  assert.ok(offered.every((id) => !id.includes('don')), 'DON!! are not offered as Water Seven cards');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [kiwi] }, 'south');
  const count = engine.pendingDecision('effectSetActiveDon', 'south').steps[0];
  if (count?.kind !== 'chooseOption') assert.fail(`expected a count choice, got ${count?.kind}`);
  assert.deepEqual(count.options.map((o) => o.id), ['0', '1'], 'at most 1 DON!!');
  engine.resolveDecision('effectSetActiveDon', { optionId: '1' }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.characters.find((c) => c?.cardId === KIWI_MOZU)?.rested, false);
  assert.equal(south.characters.find((c) => c?.cardId === MOMOO)?.rested, true, 'Momoo is not Water Seven');
  assert.equal(south.activeDon, 1);
  assert.equal(south.restedDon, 2);
});
