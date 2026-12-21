// OP18-027 Zoro & Sogeking. What its printed text promises:
// - during the opponent's turn, its player's active Monkey.D.Luffy Leader with
//   3 or more DON!! given has 7000 base power;
// - when it is played, up to 2 of its player's DON!! are set active; then up to
//   1 opposing Character with a cost of 6 or less cannot be rested until the
//   end of the opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ZORO_SOGEKING = 'OP18-027';
const LUFFY_LEADER = 'OP13-001'; // Monkey.D.Luffy
const VIVI_LEADER = 'OP04-001'; // Nefeltari Vivi
const MOUNTAIN_GOD = 'EB01-018'; // cost 5
const KURO = 'OP04-023'; // cost 6
const SAN_GOROU = 'OP05-065'; // cost 6
const JINBE = 'OP09-067'; // cost 7
const STRAW_SWORD = 'ST02-017'; // rests up to 1 opposing Character, cost 2

test('OP18-027 sets 2 DON!! active and keeps an opposing cost 6 or less Character from being rested until after its next turn', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [ZORO_SOGEKING, STRAW_SWORD, STRAW_SWORD], activeDon: 5, restedDon: 2 },
    { character: [MOUNTAIN_GOD, JINBE] },
  );
  const god = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const jinbe = engine.findCardInZone('north', 'character', JINBE);

  engine.play(ZORO_SOGEKING, 'south');
  const count = engine.pendingDecision('effectSetActiveDon', 'south').steps[0];
  if (count?.kind !== 'chooseOption') assert.fail(`expected a count choice, got ${count?.kind}`);
  assert.deepEqual(count.options.map((o) => o.id), ['0', '1', '2'], 'at most 2 DON!! may be set active');
  engine.resolveDecision('effectSetActiveDon', { optionId: '2' }, 'south');
  assert.equal(engine.getView('south').players.south.activeDon, 2, 'all 5 paid, then 2 set active');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(god));
  assert.ok(!offered.includes(jinbe), 'the cost 7 Jinbe is not offered');
  engine.resolveDecision('effectTargetSelection', { selectedIds: [god] }, 'south');

  const restGodWithStrawSword = () => {
    engine.play(STRAW_SWORD, 'south');
    const step = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
    if (step?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${step?.kind}`);
    const offered = step.candidates.some((c) => c.ref.id === god);
    engine.resolveDecision('effectTargetSelection', { selectedIds: offered ? [god] : [] }, 'south');
    return engine.getView('north').players.north.characters.find((c) => c?.instanceId === god)?.rested;
  };
  assert.equal(restGodWithStrawSword(), false, 'Mountain God cannot be rested this turn');

  engine.endTurn('south');
  assert.equal(engine.getView('north').activeSeat, 'north');
  const attack = engine.expectFailure({
    type: 'declareAttack',
    seat: 'north',
    attackerId: god,
    targetId: engine.leader('south'),
  });
  assert.equal(attack.accepted, false, 'on the opponent turn it still cannot be rested, so it cannot attack');
  engine.endTurn('north');
  assert.equal(restGodWithStrawSword(), true, 'after the opponent turn ends, Mountain God can be rested again');
});

function leaderPowerOnOpponentTurn(leaderCardId: string, don: number, attack: boolean) {
  const engine = OnePieceTestEngine.create(
    { leaderCardId, character: [ZORO_SOGEKING], activeDon: don },
    { life: 5 },
  );
  const leader = engine.leader('south');
  engine.attachDon(leader, don, 'south');
  if (attack) engine.declareAttack(leader, engine.leader('north'), 'south');
  engine.endTurn('south');
  if (engine.hasPendingChoice('south')) engine.decline('south');
  return engine.getView('south').players.south.leader.power;
}

test('OP18-027 makes an active Monkey.D.Luffy Leader with 3 DON!! 7000 base power on the opponent turn', () => {
  assert.equal(leaderPowerOnOpponentTurn(LUFFY_LEADER, 3, false), 7000);
});

test('OP18-027 leaves the Leader at 5000 with 2 DON!!, when rested, or when it is not Monkey.D.Luffy', () => {
  assert.equal(leaderPowerOnOpponentTurn(LUFFY_LEADER, 2, false), 5000, 'only 2 DON!! given');
  assert.equal(leaderPowerOnOpponentTurn(LUFFY_LEADER, 3, true), 5000, 'rested after attacking');
  assert.equal(leaderPowerOnOpponentTurn(VIVI_LEADER, 3, false), 5000, 'another Leader');
});

test('OP18-027 cost 6 Characters can be chosen', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [ZORO_SOGEKING], activeDon: 5 },
    { character: [KURO, SAN_GOROU] },
  );
  engine.play(ZORO_SOGEKING, 'south');
  engine.resolveDecision('effectSetActiveDon', { optionId: '0' }, 'south');
  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  if (pick?.kind !== 'selectEntity') assert.fail(`expected a target pick, got ${pick?.kind}`);
  assert.equal(pick.candidates.filter((c) => c.ref.id !== 'skip').length, 2);
});
