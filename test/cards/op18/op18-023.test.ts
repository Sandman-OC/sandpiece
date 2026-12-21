// OP18-023 Gaimon. What its printed text promises: when it is played, up to 1
// of its player's East Blue type Leader or Characters gains Banish for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const GAIMON = 'OP18-023';
const MOMOO = 'OP03-035'; // East Blue, 4000 power
const SANJI = 'OP04-007'; // not East Blue

test('OP18-023 gives Banish to an East Blue Character when played', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [GAIMON], character: [{ cardId: MOMOO, attachedDon: 1 }, SANJI], activeDon: 1 },
    { life: 4 },
  );
  const momoo = engine.findCardInZone('south', 'character', MOMOO);
  const sanji = engine.findCardInZone('south', 'character', SANJI);

  engine.play(GAIMON, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(momoo));
  assert.ok(!offered.includes(sanji), 'Sanji is not East Blue');
  assert.ok(!offered.includes(engine.leader('south')), 'the default Leader is not East Blue');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [momoo] }, 'south');

  const north = () => engine.getView('north').players.north;
  const handBefore = north().hand.length;
  engine.declareAttack(momoo, engine.leader('north'), 'south');
  assert.equal(north().lifeCount, 3);
  assert.equal(north().hand.length, handBefore, 'Banish: the Life card does not go to hand');
  assert.equal(north().trash.length, 1);
});
