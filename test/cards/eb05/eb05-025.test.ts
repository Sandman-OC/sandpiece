// EB05-025 Domino, Character. What its printed text promises:
// - when played, its player looks at the top 3 cards of their deck, adds up
//   to 1 Impel Down card to hand and puts the rest at the bottom in any order;
// - as a [Trigger], it runs that same effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const DOMINO = 'EB05-025';
const SPHINX = 'OP02-088'; // Impel Down, no effect
const BLUGORI = 'OP02-084'; // Impel Down, no effect
const DOMA = 'EB01-005'; // Whitebeard Pirates Allies, no effect
const MOUNTAIN_GOD = 'EB01-018'; // 7000 power, no effect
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

const DECK = [SPHINX, DOMA, BLUGORI, FILLER, FILLER, FILLER];

// Checks the look-at-3 search from the point where its pick is asked for.
function searchesTopThree(engine: OnePieceTestEngine) {
  const deckCards = () => engine.getState().players.south.deck.map((id) => engine.getState().cards[id]!.cardId);
  const inDeck = (id: string) => engine.findCardInZone('south', 'deck', id);
  const sphinx = inDeck(SPHINX);
  const doma = inDeck(DOMA);
  const blugori = inDeck(BLUGORI);

  const choices = offered(engine, 'south');
  assert.deepEqual(new Set(choices), new Set([sphinx, blugori]), 'only the Impel Down cards');
  assert.ok(!choices.includes(doma));
  const tooMany = engine.expectFailure({
    type: 'resolvePrompt',
    seat: 'south',
    promptId: prompt(engine, 'south').id,
    selectedIds: [sphinx, blugori],
  });
  assert.equal(tooMany.accepted, false, 'a second card is refused');
  pick(engine, 'south', [blugori]);
  assert.equal(prompt(engine, 'south').kind, 'orderItems', 'the rest go to the bottom in an order of its choice');
  pick(engine, 'south', offered(engine, 'south'));

  assert.ok(board(engine, 'south').hand.some((c) => c.instanceId === blugori), 'Blugori is added to hand');
  assert.deepEqual(deckCards().slice(0, 3), [FILLER, FILLER, FILLER]);
  assert.deepEqual(new Set(deckCards().slice(3)), new Set([SPHINX, DOMA]), 'the other two are at the bottom');
}

test('EB05-025 adds up to 1 Impel Down card from the top 3 to hand when played', () => {
  const engine = OnePieceTestEngine.create({ hand: [DOMINO], deck: DECK, activeDon: 2 }, {});
  engine.play(DOMINO, 'south');
  searchesTopThree(engine);
});

test('EB05-025 as a [Trigger] runs the same search', () => {
  const engine = OnePieceTestEngine.create(
    { life: [DOMINO, FILLER, FILLER], deck: DECK },
    { character: [{ cardId: MOUNTAIN_GOD, playedOnTurn: 0 }], deck: 10 },
    { activeSeat: 'north' },
  );
  engine.asNorth().attack(MOUNTAIN_GOD, engine.leader('south'));
  engine.asSouth().activateLifeTrigger();
  searchesTopThree(engine);
});
