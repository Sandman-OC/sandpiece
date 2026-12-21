// EB05-014 Shirahoshi, Character. What its printed text promises:
// - when played, its player looks at the top 5 cards of their deck, adds up
//   to 2 Megalo or Neptunian cards to hand and trashes the rest;
// - as an Activate: Main, its player may rest it to give up to 1 of their
//   Neptunian Characters with 6000 power or less [Rush] during this turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const SHIRAHOSHI = 'EB05-014';
const MEGALO = 'EB04-018';
const SCALED = 'OP11-026'; // Neptunian, 8000 power, no effect
const BIRD = 'OP11-033'; // Neptunian, 7000 power, no effect
const SPOTTED = 'OP11-036'; // Neptunian, 5000 power
const KOMACHIYO = 'OP01-010'; // Land of Wano, no effect
const MOUNTAIN_GOD = 'EB01-018'; // Land of Wano, no effect
const SHINOBU = 'OP01-043'; // Land of Wano, 5000 power, no effect
const FILLER = 'OP13-013';

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];

function prompt(engine: OnePieceTestEngine, seat: Seat) {
  const decision = engine.getView(seat).decisions.find((d) => d.kind !== 'chooseAction');
  assert.ok(decision, `${seat} is asked to choose`);
  return decision;
}

function offered(engine: OnePieceTestEngine, seat: Seat): string[] {
  const step = prompt(engine, seat).steps[0];
  assert.ok(step && 'candidates' in step, 'a pick of cards is asked for');
  return step.candidates.filter((c) => c.legal !== false).map((c) => c.ref.id);
}

function pick(engine: OnePieceTestEngine, seat: Seat, selectedIds: string[]) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, selectedIds });
}

test('EB05-014 adds up to 2 Megalo or Neptunian cards from the top 5 to hand and trashes the rest', () => {
  const engine = OnePieceTestEngine.create(
    {
      hand: [SHIRAHOSHI],
      deck: [SCALED, MEGALO, KOMACHIYO, BIRD, MOUNTAIN_GOD, FILLER, FILLER, FILLER],
      activeDon: 1,
    },
    {},
  );
  const inDeck = (id: string) => engine.findCardInZone('south', 'deck', id);
  const scaled = inDeck(SCALED);
  const megalo = inDeck(MEGALO);
  const bird = inDeck(BIRD);
  const komachiyo = inDeck(KOMACHIYO);
  const mountainGod = inDeck(MOUNTAIN_GOD);

  engine.play(SHIRAHOSHI, 'south');
  assert.deepEqual(new Set(offered(engine, 'south')), new Set([scaled, megalo, bird]), 'only Megalo and the Neptunians');
  const tooMany = engine.expectFailure({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: prompt(engine, 'south').id,
    selectedIds: [scaled, megalo, bird],
  });
  assert.equal(tooMany.accepted, false, 'a third card is refused');
  pick(engine, 'south', [scaled, megalo]);

  const handIds = board(engine, 'south').hand.map((c) => c.instanceId);
  assert.deepEqual(new Set(handIds), new Set([scaled, megalo]));
  const trashIds = board(engine, 'south').trash.map((c) => c.instanceId);
  assert.deepEqual(new Set(trashIds), new Set([bird, komachiyo, mountainGod]), 'the other 3 looked at are trashed');
  assert.equal(engine.getState().players.south.deck.length, 3);
});

test('EB05-014 rests itself to give a Neptunian of 6000 power or less [Rush] this turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      character: [
        SHIRAHOSHI,
        { cardId: SPOTTED, playedOnTurn: 1 },
        { cardId: SCALED, playedOnTurn: 1 },
        { cardId: SHINOBU, playedOnTurn: 1 },
      ],
      deck: 10,
    },
    { deck: 10 },
  );
  const onField = (id: string) => engine.findCardInZone('south', 'character', id);
  const shirahoshi = onField(SHIRAHOSHI);
  const spotted = onField(SPOTTED);
  const scaled = onField(SCALED);
  const shinobu = onField(SHINOBU);
  const opponentLeader = engine.leader('north');
  assert.throws(() => engine.asSouth().attack(spotted, opponentLeader), /cannot attack/, 'played this turn, it cannot attack yet');

  engine.activateMain(SHIRAHOSHI, 'south');
  engine.acceptLeadingOptional('south');
  assert.equal(board(engine, 'south').characters.find((c) => c?.instanceId === shirahoshi)?.rested, true, 'it rests itself');
  const choices = offered(engine, 'south');
  assert.deepEqual(choices, [spotted], 'not the 8000 power Neptunian nor the Land of Wano Character');
  assert.ok(!choices.includes(scaled) && !choices.includes(shinobu));
  pick(engine, 'south', [spotted]);

  assert.throws(() => engine.asSouth().attack(scaled, opponentLeader), /cannot attack/, 'the other Neptunian still cannot');
  const lifeBefore = board(engine, 'north').lifeCount;
  engine.asSouth().attack(spotted, opponentLeader);
  assert.equal(board(engine, 'north').lifeCount, lifeBefore - 1, 'the Neptunian attacks on the turn it was played');
});
