// OP18-015 Eyelashes. What its printed text promises: when the opponent
// attacks, its player may trash it; then, if their Leader has the Alabasta
// type, up to 1 opposing Leader or Character gets -3000 power for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const EYELASHES = 'OP18-015';
const ALABASTA_LEADER = 'OP04-001'; // Nefeltari Vivi, Alabasta
const OTHER_LEADER = 'OP13-001'; // Monkey.D.Luffy, not Alabasta
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power

function opponentAttacks(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [EYELASHES] },
    { character: [MOUNTAIN_GOD] },
    { activeSeat: 'north' },
  );
  const god = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const godPower = () => engine.getView('north').players.north.characters.find((c) => c?.instanceId === god)?.power;
  engine.declareAttack(god, engine.leader('south'), 'north');
  engine.accept('south');
  return { engine, god, godPower };
}

test('OP18-015 trashes itself to give the attacker -3000 power under an Alabasta Leader', () => {
  const { engine, god, godPower } = opponentAttacks(ALABASTA_LEADER);
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(god) && offered.includes(engine.leader('north')), 'Leader or Character');
  const lifeBefore = engine.getView('south').players.south.lifeCount;
  engine.resolveDecision('effectTargetSelection', { selectedIds: [god] }, 'south');

  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === EYELASHES), 'Eyelashes was trashed');
  assert.equal(godPower(), 4000);
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore, 'the 4000 power attack failed on a 5000 Leader');
});

test('OP18-015 is still trashed but gives no -3000 under a Leader without the Alabasta type', () => {
  const { engine, godPower } = opponentAttacks(OTHER_LEADER);
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === EYELASHES));
  assert.equal(engine.hasPendingChoice('south'), false, 'no target is asked for');
  assert.equal(godPower(), 7000);
});
