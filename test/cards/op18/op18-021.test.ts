// OP18-021 Franky, Leader. What its printed text promises:
// - Stage cards in its player's hand have a +3000 Counter (the engine lets only
//   Characters counter, so this part is not run and not tested here);
// - once per turn, as an Activate: Main, its player may return 1 DON!! to play a
//   Stage card with a cost of 5 or less from hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FRANKY = 'OP18-021';
const GALLEY_LA = 'OP03-075'; // Stage, cost 3
const EMPTY_THRONE = 'OP13-099'; // Stage, cost 7
const KIWI_MOZU = 'OP03-061'; // Character, cost 2

test('OP18-021 returns 1 DON!! to play a Stage of cost 5 or less from hand, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: FRANKY, hand: [GALLEY_LA, EMPTY_THRONE, KIWI_MOZU], activeDon: 2 },
    {},
  );
  const galleyLa = engine.findCardInZone('south', 'hand', GALLEY_LA);
  const donDeckBefore = engine.getView('south').players.south.donDeckCount;

  engine.activateMain(engine.leader('south'), 'south');
  engine.acceptLeadingOptional('south');
  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a card pick, got ${pick?.kind}`);
  assert.deepEqual(
    pick.candidates.map((c) => c.ref.id).filter((id) => id !== 'skip'),
    [galleyLa],
    'the cost 7 Stage and the Character are not offered',
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: [galleyLa] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(south.stage?.instanceId, galleyLa, 'Galley-La Company is in play');
  assert.equal(south.activeDon, 1, 'one DON!! returned and the Stage cost nothing');
  assert.equal(south.donDeckCount, donDeckBefore + 1);

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.leader('south'),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});
