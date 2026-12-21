// EB05-010 Nico Robin, Leader. What its printed text promises:
// - once per turn, when one of its player's Wisdom Characters without
//   [Blocker] is K.O.'d, up to 1 card from the top of their deck goes on top
//   of their Life;
// - once per turn, as an Activate: Main, up to 1 of its player's Wisdom
//   Characters with 6000 power or less is set active.
// The engine cannot leave out Characters with [Blocker] (see the definition),
// so no test claims that limit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const ROBIN = 'EB05-010';
const KOMEI = 'EB02-034'; // Wisdom, 6000 power, no effect
const CROCUS = 'EB01-041'; // Wisdom, 8000 power, no effect
const MOUNTAIN_GOD = 'EB01-018'; // Strike, 7000 power, no effect
const DON_ACCINO = 'EB02-004'; // 10000 power, no effect
const SABO = 'EB02-002'; // Special, 5000 power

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

function answer(engine: OnePieceTestEngine, seat: Seat, optionId: string) {
  engine.exec({ type: 'resolvePrompt', seat, promptId: prompt(engine, seat).id, optionId });
}

test('EB05-010 sets a rested Wisdom Character of 6000 power or less active, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: ROBIN,
      character: [
        { cardId: KOMEI, rested: true },
        { cardId: CROCUS, rested: true },
        { cardId: SABO, rested: true },
      ],
      deck: 10,
    },
    {},
  );
  const komei = engine.findCardInZone('south', 'character', KOMEI);

  engine.activateMain(engine.leader('south'), 'south');
  assert.deepEqual(offered(engine, 'south'), [komei], 'the 8000 power Crocus and the Special Sabo are not offered');
  pick(engine, 'south', [komei]);
  assert.equal(board(engine, 'south').characters.find((c) => c?.instanceId === komei)?.rested, false);

  const again = engine.expectFailure({
    type: 'activateEffect',
    seat: 'south',
    sourceInstanceId: engine.leader('south'),
    trigger: 'activateMain',
  });
  assert.equal(again.accepted, false, 'a second activation in the same turn is refused');
});

test('EB05-010 adds the top deck card to Life when a Wisdom Character is K.O.d, once per turn', () => {
  const engine = OnePieceTestEngine.create(
    {
      leaderCardId: ROBIN,
      character: [
        { cardId: MOUNTAIN_GOD, rested: true },
        { cardId: KOMEI, rested: true },
        { cardId: CROCUS, rested: true },
      ],
      deck: 10,
    },
    {
      character: [
        { cardId: DON_ACCINO, playedOnTurn: 0 },
        { cardId: DON_ACCINO, playedOnTurn: 0 },
        { cardId: DON_ACCINO, playedOnTurn: 0 },
      ],
      deck: 10,
    },
    { activeSeat: 'north' },
  );
  const attackers = engine.getState().players.north.characterArea.filter((id): id is string => Boolean(id));
  const target = (cardId: string) => engine.findCardInZone('south', 'character', cardId);
  const topDeck = engine.getState().players.south.deck[0];

  engine.declareAttack(attackers[0]!, target(MOUNTAIN_GOD), 'north');
  assert.equal(engine.hasPendingChoice('south'), false, 'a Strike Character leaving adds nothing');
  assert.equal(board(engine, 'south').lifeCount, 4);

  engine.declareAttack(attackers[1]!, target(KOMEI), 'north');
  answer(engine, 'south', '1');
  assert.equal(board(engine, 'south').lifeCount, 5, 'the Wisdom Komei leaving adds 1 Life');
  assert.equal(engine.getState().players.south.life[0], topDeck, 'the top deck card is now the top Life card');

  engine.declareAttack(attackers[2]!, target(CROCUS), 'north');
  assert.equal(engine.hasPendingChoice('south'), false, 'not a second time this turn');
  assert.equal(board(engine, 'south').lifeCount, 5);
});
