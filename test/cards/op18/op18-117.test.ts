// OP18-117 Buster Call, Event. What its printed text promises:
// - [Main] its player may trash all their Life cards; if they do and their Leader is
//   Spandam, every Character on the field is trashed, then they play up to 5 Vice
//   Admiral Characters with different names from their deck or trash, and shuffle
//   their deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const BUSTER_CALL = 'OP18-117';
const SPANDAM_LEADER = 'OP18-079';
const ONIGUMO = 'OP18-098'; // Vice Admiral
const STRAWBERRY = 'OP18-104'; // Vice Admiral
const DOBERMAN = 'OP18-106'; // Vice Admiral
const MOMONGA = 'OP18-111'; // Vice Admiral
const YAMAKAJI = 'OP18-112'; // Vice Admiral
const KAROO = 'ST01-003';
const VIVI = 'ST01-009';
const ROBIN = 'ST01-008';
const FRANKY = 'ST01-010'; // not a Vice Admiral
const ZORO = 'ST14-013';

function buster(leaderCardId: string) {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId,
      hand: [BUSTER_CALL],
      activeDon: 10,
      life: [KAROO, VIVI],
      deck: [ONIGUMO, STRAWBERRY, DOBERMAN, FRANKY, ONIGUMO],
      trash: [MOMONGA, YAMAKAJI],
      character: [{ cardId: FRANKY, playedOnTurn: 0 }],
    },
    { character: [{ cardId: ROBIN, playedOnTurn: 0 }, { cardId: ZORO, playedOnTurn: 0 }] },
  );
  engine.play(BUSTER_CALL, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');
  return engine;
}

test('OP18-117 with a Spandam Leader trashes Life and every Character, then plays 5 Vice Admirals with different names', () => {
  const engine = buster(SPANDAM_LEADER);
  assert.equal(engine.getView('south').players.south.lifeCount, 0, 'all Life cards were trashed');
  assert.equal(engine.getView('north').players.north.characters.filter(Boolean).length, 0, 'opposing Characters were trashed');

  const pick = engine.pendingDecision('effectPlaySelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const state = engine.getState();
  const offered = pick.candidates.filter((c) => c.legal).map((c) => state.cards[c.ref.id]!.cardId);
  assert.equal(offered.includes(FRANKY), false, 'a Character without the Vice Admiral type is not offered');
  assert.deepEqual(new Set(offered), new Set([ONIGUMO, STRAWBERRY, DOBERMAN, MOMONGA, YAMAKAJI]), 'from both deck and trash');

  const both = pick.candidates.filter((c) => state.cards[c.ref.id]!.cardId === ONIGUMO).map((c) => c.ref.id);
  assert.equal(both.length, 2);
  const promptId = engine.getView('south').decisions[0]!.id;
  engine.expectFailure({ type: 'resolvePrompt', seat: 'south', promptId, selectedIds: both });

  const picked = [ONIGUMO, STRAWBERRY, DOBERMAN, MOMONGA, YAMAKAJI].map(
    (cardId) => pick.candidates.find((c) => state.cards[c.ref.id]!.cardId === cardId)!.ref.id,
  );
  engine.resolveDecision('effectPlaySelection', { selectedIds: picked }, 'south');

  const south = engine.getView('south').players.south;
  assert.deepEqual(
    new Set(south.characters.filter(Boolean).map((c) => c!.cardId)),
    new Set([ONIGUMO, STRAWBERRY, DOBERMAN, MOMONGA, YAMAKAJI]),
    'the five were played and the old Franky is gone',
  );
  assert.ok(south.trash.some((c) => c.cardId === FRANKY), 'its player\'s own Character was trashed too');
  assert.equal(engine.getState().capabilityHistory.length, 0);
});

test('OP18-117 without a Spandam Leader only trashes the Life cards', () => {
  const engine = buster('OP13-001');
  assert.equal(engine.getView('south').players.south.lifeCount, 0);
  assert.equal(engine.hasPendingChoice('south'), false);
  assert.equal(engine.getView('north').players.north.characters.filter(Boolean).length, 2, 'no Character was trashed');
  assert.equal(engine.getView('south').players.south.characters.filter(Boolean).length, 1);
});
