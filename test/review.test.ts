// The replay review, as the approved coaching plan's replay-review part asks:
// a replay with a known poor choice, an attack into a stronger card, is
// flagged; a review at a fixed step budget gives the same marks twice; and
// the review is saved with the replay, whose format went up, while a replay
// saved before reviews existed still opens.
//
// The fixture is a whole seeded game between the board's ready decks with the
// computer at Medium, saved as Sandpiece saved replays before reviews (format
// 1). The player's seat was played by the medium bot except once, on turn 3,
// where it attacked the computer's Leader with a Character of less power.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAYER_SEAT } from '../src/game/host.ts';
import { rebuild } from '../src/replay/rebuild.ts';
import { parseRecord, RECORD_FORMAT, shareText } from '../src/replay/record.ts';
import { flagged, reviewInThread, reviewPoints, type ReviewPoint } from '../src/replay/review.ts';

const text = readFileSync(new URL('./fixtures/replay-poor-attack.json', import.meta.url), 'utf8');
const record = parseRecord(text);
const BUDGET = { ms: Infinity, steps: 40 };

/** The player's attacks whose attacker had less power than its target, as the board showed both before the move. */
function weakerAttacks(): number[] {
  const { steps } = rebuild(record);
  return record.commands.flatMap((command, i) => {
    if (command.type !== 'declareAttack' || command.seat !== PLAYER_SEAT) return [];
    const cards = Object.values(steps[i]!.snapshot.view.players).flatMap((p) => [p.leader, ...p.characters]);
    const power = (id: string) => cards.find((c) => c?.instanceId === id)?.power ?? null;
    const attack = power(command.attackerId);
    const defence = power(command.targetId);
    return attack !== null && defence !== null && attack < defence ? [i] : [];
  });
}

test('a replay saved before reviews existed still opens, with no review', () => {
  assert.equal(JSON.parse(text).format, 1);
  assert.equal(record.review, undefined);
  assert.equal(rebuild(record).stopped, null);
});

test('an attack into a stronger card is flagged, and the rule checks flag no other move of the medium bot', () => {
  const poor = weakerAttacks();
  assert.equal(poor.length, 1, 'the fixture holds one such attack');
  const review = reviewInThread(record, 'quick', BUDGET, (p) => p.move === poor[0]);
  const reviewed = review.moves.find((m) => m.move === poor[0])!;
  assert.equal(reviewed.rule, 'attack-into-stronger');
  assert.ok(flagged(reviewed));
  const ruled = reviewPoints(record).filter((p) => p.rule !== null).map((p) => p.move);
  assert.deepEqual(ruled, poor);
});

test('a review at a fixed step budget gives the same marks twice, quick and deep', () => {
  // The first decisions of each kind keep the test short: the redraw, plays, attacks and counters.
  const points = reviewPoints(record);
  const some = new Set(points.slice(0, 10).map((p) => p.move));
  const only = (p: ReviewPoint) => some.has(p.move);
  const quick = reviewInThread(record, 'quick', BUDGET, only);
  assert.equal(quick.moves.length, some.size);
  assert.ok(quick.moves.some((m) => m.mark !== null), 'the search weighed some of them');
  assert.deepEqual(reviewInThread(record, 'quick', BUDGET, only).moves, quick.moves);
  const fewer = new Set([...some].slice(1, 4));
  const deep = reviewInThread(record, 'deep', BUDGET, (p) => fewer.has(p.move));
  assert.equal(deep.moves.length, fewer.size);
  assert.deepEqual(reviewInThread(record, 'deep', BUDGET, (p) => fewer.has(p.move)).moves, deep.moves);
});

test("a reviewed replay's file carries its review, and opens with it", () => {
  const poor = weakerAttacks()[0]!;
  const review = reviewInThread(record, 'quick', BUDGET, (p) => p.move === poor);
  const opened = parseRecord(shareText({ ...record, format: RECORD_FORMAT, review, starred: true }));
  assert.deepEqual(opened.review, review);
  assert.equal(opened.starred, undefined);
});
