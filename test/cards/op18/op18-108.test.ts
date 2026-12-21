// OP18-108 Funkfreed, Character. What its printed text promises:
// - when played, its player may trash a card whose type includes CP from hand to draw
//   2 cards;
// - [Activate: Main] its player may rest it to give one of their Spandam 1000 more power
//   for the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const FUNKFREED = 'OP18-108';
const KUMADORI = 'OP03-082'; // CP9, no effect
const SPANDAM_CHARACTER = 'OP03-086'; // a Spandam Character, 2000 power
const SPANDAM_LEADER = 'OP18-079';
const KAROO = 'ST01-003'; // untyped

test('OP18-108 trashes a CP card from hand to draw 2 when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [FUNKFREED, KUMADORI, KAROO], activeDon: 1, deck: 5 }, {});
  engine.play(FUNKFREED, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const south = engine.getView('south').players.south;
  assert.ok(south.trash.some((c) => c.cardId === KUMADORI), 'the CP card paid the cost');
  assert.ok(south.hand.some((c) => c.cardId === KAROO), 'the untyped Karoo could not pay it');
  assert.equal(south.hand.length, 3, 'Karoo and two drawn cards');
  assert.equal(south.deckCount, 3);
});

test('OP18-108 rests itself to give a Spandam 1000 power for the turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: SPANDAM_LEADER,
      character: [
        { cardId: FUNKFREED, playedOnTurn: 0 },
        { cardId: SPANDAM_CHARACTER, playedOnTurn: 0 },
        { cardId: KUMADORI, playedOnTurn: 0 },
      ],
    },
    {},
  );
  engine.activateMain(FUNKFREED, 'south');
  engine.resolveDecision('effectOptional', { optionId: 'yes' }, 'south');

  const pick = engine.pendingDecision('effectTargetSelection', 'south').steps[0];
  assert.equal(pick?.kind, 'selectEntity');
  if (pick?.kind !== 'selectEntity') return;
  const spandam = engine.findCardInZone('south', 'character', SPANDAM_CHARACTER);
  assert.deepEqual(
    new Set(pick.candidates.map((c) => c.ref.id)),
    new Set([engine.leader('south'), spandam]),
    'the Spandam Leader and Character are offered, Kumadori is not',
  );
  const spandamPower = () => engine.getView('south').players.south.characters.find((c) => c?.cardId === SPANDAM_CHARACTER)?.power;
  assert.equal(spandamPower(), 2000);
  engine.resolveDecision('effectTargetSelection', { selectedIds: [spandam] }, 'south');

  const south = engine.getView('south').players.south;
  assert.equal(spandamPower(), 3000, '1000 more for the turn');
  assert.equal(south.characters.find((c) => c?.cardId === FUNKFREED)!.rested, true, 'Funkfreed was rested to pay');
});
