// EB05-018 Rebecca, Character. What its printed text promises: when played,
// up to 1 of the opponent's rested Characters with a cost of 6 or less stays
// rested through the opponent's next Refresh Phase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const REBECCA = 'EB05-018';
const MOUNTAIN_GOD = 'EB01-018'; // cost 5, no effect
const CROCUS = 'EB01-041'; // cost 6, no effect
const JONATHAN = 'EB02-043'; // cost 7, no effect

type Seat = 'south' | 'north';
const board = (engine: OnePieceTestEngine, seat: Seat) => engine.getView(seat).players[seat];
const restedOf = (engine: OnePieceTestEngine, seat: Seat, id: string) =>
  board(engine, seat).characters.find((c) => c?.instanceId === id)?.rested;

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

test('EB05-018 keeps a rested opponent Character of cost 6 or less rested through their next Refresh Phase only', () => {
  const engine = OnePieceTestEngine.create(
    { hand: [REBECCA], deck: 10, activeDon: 1 },
    {
      character: [
        { cardId: MOUNTAIN_GOD, rested: true },
        { cardId: JONATHAN, rested: true },
        CROCUS,
      ],
      deck: 10,
    },
  );
  const mountainGod = engine.findCardInZone('north', 'character', MOUNTAIN_GOD);
  const jonathan = engine.findCardInZone('north', 'character', JONATHAN);

  engine.play(REBECCA, 'south');
  assert.deepEqual(offered(engine, 'south'), [mountainGod], 'not the cost 7 Jonathan nor the active Crocus');
  pick(engine, 'south', [mountainGod]);

  engine.endTurn('south');
  assert.equal(engine.getState().activeSeat, 'north');
  assert.equal(restedOf(engine, 'north', mountainGod), true, 'it stays rested in the next Refresh Phase');
  assert.equal(restedOf(engine, 'north', jonathan), false, 'the other rested Character is set active');

  engine.endTurn('north');
  engine.endTurn('south');
  assert.equal(restedOf(engine, 'north', mountainGod), false, 'it is set active in the Refresh Phase after that');
});
