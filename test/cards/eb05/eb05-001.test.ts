// EB05-001 Jewelry Bonney, Character. What its printed text promises:
// - on play, if its player's Leader has the Supernovas type, draw 2 and then
//   play up to 2 Character cards with 2000 power or less from hand;
// - once per turn, as an Activate: Main, up to 1 of the opponent's Leader or
//   Characters with 6000 power or more gets -1000 power until the end of the
//   opponent's next End Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BONNEY = 'EB05-001';
const SUPERNOVAS_LEADER = 'ST01-001'; // Monkey.D.Luffy, Supernovas
const OTHER_LEADER = 'ST38-001'; // Mr.0(Crocodile), not Supernovas
const FOSSA = 'OP03-010'; // 2000 power, Blocker only
const BUNNY_JOE = 'OP05-013'; // 2000 power, Blocker only
const HIGUMA = 'OP13-013'; // 3000 power
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function offered(engine: OnePieceTestEngine, seat: Seat): string[] {
  const step = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction')?.steps[0];
  assert.ok(step && 'candidates' in step, 'a pick is asked for');
  return step.candidates.filter((c) => c.legal !== false).map((c) => c.ref.id);
}

function pick(engine: OnePieceTestEngine, seat: Seat, selectedIds: string[]) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction')!;
  engine.exec({ type: 'resolvePrompt', seat, promptId: decision.id, selectedIds });
}

test('EB05-001 draws 2 and plays up to 2 Characters of 2000 power or less when the Leader is Supernovas', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: SUPERNOVAS_LEADER, hand: [BONNEY, FOSSA, BUNNY_JOE, HIGUMA], deck: 10, activeDon: 5 },
    {},
  );
  const fossa = engine.findCardInZone('south', 'hand', FOSSA);
  const bunnyJoe = engine.findCardInZone('south', 'hand', BUNNY_JOE);
  const higuma = engine.findCardInZone('south', 'hand', HIGUMA);

  engine.play(BONNEY, 'south');
  assert.equal(board(engine, 'south').deckCount, 8, 'draws 2');
  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([fossa, bunnyJoe]), 'only the 2000 power Characters are offered');
  assert.ok(!choices.includes(higuma), 'the 3000 power Higuma is not offered');
  pick(engine, 'south', [fossa, bunnyJoe]);

  const onField = board(engine, 'south').characters.flatMap((c) => (c?.cardId ? [c.cardId] : []));
  assert.deepEqual(onField.sort(), [BONNEY, BUNNY_JOE, FOSSA].sort());
  assert.equal(board(engine, 'south').activeDon, 0, 'the played Characters cost no DON!!');
});

test('EB05-001 neither draws nor plays when the Leader is not Supernovas', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: OTHER_LEADER, hand: [BONNEY, FOSSA], deck: 10, activeDon: 5 },
    {},
  );
  engine.play(BONNEY, 'south');
  assert.equal(engine.hasPendingChoice('south'), false, 'nothing to choose');
  assert.equal(board(engine, 'south').deckCount, 10, 'no draw');
  assert.equal(board(engine, 'south').handCount, 1, 'Fossa stays in hand');
});

test('EB05-001 gives -1000 to an opponent card of 6000 power or more until the end of their next turn, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    { leaderCardId: SUPERNOVAS_LEADER, character: [{ cardId: BONNEY, playedOnTurn: 0 }], deck: 10 },
    { character: [MOUNTAIN_GOD, FOSSA], deck: 10 },
  );
  const mountainGod = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const godPower = () => board(engine, 'north').characters.find((c) => c?.instanceId === mountainGod)?.power;

  engine.activateMain(BONNEY, 'south');
  assert.deepEqual(offered(engine, 'south'), [mountainGod], 'the 5000 power Leader and 2000 power Fossa are not offered');
  pick(engine, 'south', [mountainGod]);
  assert.equal(godPower(), 6000);

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.findCardInZone('south', 'character', BONNEY),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');

  engine.endTurn('south');
  assert.equal(engine.getState().activeSeat, 'north');
  assert.equal(godPower(), 6000, 'still -1000 during the opponent turn');
  engine.endTurn('north');
  assert.equal(godPower(), 7000, 'back to 7000 after the opponent End Phase');
});
