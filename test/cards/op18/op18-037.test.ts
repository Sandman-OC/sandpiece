// OP18-037 Yokozuna. What its printed text promises:
// - Blocker;
// - when it is K.O.d, up to 1 opposing card is rested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnePieceTestEngine } from '@tcg/op-engine';
import '../../../src/sets/index.ts';

const YOKOZUNA = 'OP18-037';
const KAROO = 'EB02-001'; // 7000 power
const MOMOO = 'OP03-035';

test('OP18-037 blocks, and when K.O.d rests an opposing card such as the Leader', () => {
  const engine = OnePieceTestEngine.create(
    { character: [YOKOZUNA] },
    { character: [KAROO, MOMOO] },
    { activeSeat: 'north' },
  );
  const yokozuna = engine.findCardInZone('south', 'character', YOKOZUNA);
  const momoo = engine.findCardInZone('north', 'character', MOMOO);
  const lifeBefore = engine.getView('south').players.south.lifeCount;

  engine.declareAttack(engine.findCardInZone('north', 'character', KAROO), engine.leader('south'), 'north');
  engine.resolveDecision('battleBlocker', { selectedIds: [yokozuna] }, 'south');
  assert.ok(engine.getView('south').players.south.trash.some((c) => c.cardId === YOKOZUNA), 'Yokozuna was K.O.d');
  assert.equal(engine.getView('south').players.south.lifeCount, lifeBefore);

  // The engine asks for the card to rest through a rest-cards prompt.
  const decision = engine.getView('south').decisions[0];
  const pick = decision?.steps[0];
  if (pick?.kind !== 'payCost') assert.fail(`expected a card to rest, got ${pick?.kind}`);
  assert.equal(pick.max, 1, 'only one card');
  const offered = pick.candidates.map((c) => c.ref.id);
  assert.ok(offered.includes(engine.leader('north')), 'the opposing Leader can be chosen');
  assert.ok(offered.includes(momoo), 'an opposing Character can be chosen');
  engine.exec({ type: 'resolvePrompt', seat: 'south', promptId: decision!.id, selectedIds: [engine.leader('north')] });
  assert.equal(engine.getView('north').players.north.leader.rested, true);
  assert.equal(engine.getView('north').players.north.characters.find((c) => c?.instanceId === momoo)?.rested, false);
});
