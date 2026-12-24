// Rule checks on OPTCGSim logs, part optcgsim-review of the approved
// coaching plan: attacks into more power, counters on attacks already
// failing, a [Blocker] left standing while the Leader was hit, and turns
// ended with DON!! for a card in hand, read from the log alone.
//
// The fixture is the real Solo v Self log the reader's own tests use. Its
// expected flags were checked by hand from the file's readable lines:
//
// - player 1 ([You]) makes none of the four choices. Each attack of theirs
//   met at least the target's power before the opponent's counters and
//   Edward.Newgate's +3000 (turn 3 Rocks 5000 against 7000 less a 2000
//   counter; turn 7 Linlin 7000 against 8000 less 3000, Stussy and Rocks
//   5000 against 7000 less 2000; turn 9 Rocks 8000 against 10000 less 2000;
//   turn 13 Shiki 9000, lowered 3000, against 8000 less 3000); their counters
//   in turns 6 and 10 were each needed (5000 against 5000 without, and 10000
//   against 10000 with one fewer); no Character of theirs with [Blocker] was
//   out while they were hit; and they ended no turn with active DON!! left
//   beside a Character they could pay for;
// - player 2, the same person's other seat, left Gloriosa ([Blocker],
//   played in turn 10) standing through the three hits of turn 11, and
//   blocked with her only in turn 13.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plainText, readOptcgsimLog, type SimGame } from '../src/replay/optcgsim.ts';
import { checkSimGame, type SimFlag } from '../src/replay/optcgsim-checks.ts';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards } from '../src/catalog/pool.ts';

const text = readFileSync(new URL('./fixtures/optcgsim-solo-1.42c.log', import.meta.url), 'utf8');
const catalog = buildCatalog(cards, null, null);
const lookup = (id: string | null) => catalog.find((c) => c.id === id);

/** Each flag as the turn and line it is shown at, and its rule. */
const where = (game: SimGame, flags: SimFlag[]) =>
  flags.map((f) => ({ turn: game.steps[f.step]!.turn, line: plainText(game.steps[f.step]!.line), rule: f.rule }));

/** The fixture with one of its lines replaced; the line must be there. */
function withLine(number: number, from: string, to: string): SimGame {
  const lines = text.split('\n');
  assert.ok(lines[number - 1]!.includes(from), `line ${number} holds ${from}`);
  lines[number - 1] = lines[number - 1]!.replace(from, to);
  return readOptcgsimLog(lines.join('\n')).games[1]!;
}

test('the fixture log flags none of your choices, and its other seat\'s [Blocker] left standing through three hits', () => {
  const [quit, won] = readOptcgsimLog(text).games as [SimGame, SimGame];
  assert.deepEqual(checkSimGame(quit, lookup), []);
  assert.deepEqual(checkSimGame(won, lookup), []);
  const theirs = checkSimGame(won, lookup, 2);
  const hit = { turn: 11, line: 'Rocks D. Xebec hit for 1 damage', rule: 'block-declined' };
  assert.deepEqual(where(won, theirs), [hit, hit, hit]);
  assert.deepEqual(
    theirs.map((f) => f.text),
    ['Rocks.D.Xebec', 'Edward.Newgate', 'Shiki'].map((attacker) => `${attacker} hit your Leader for 1 damage while your [Blocker] Gloriosa stood and did not block.`),
  );
});

test('an attack of yours that fails before the opponent answers is flagged at the attack, with the log\'s powers', () => {
  // Turn 7: your Stussy attacks the opponent's Leader, who adds a 2000 counter. Here Stussy has 4000, not 5000.
  const game = withLine(778, '[5000] vs', '[4000] vs');
  const flags = checkSimGame(game, lookup);
  assert.deepEqual(where(game, flags), [{ turn: 7, line: 'Stussy attacking Rocks D. Xebec', rule: 'attack-into-stronger' }]);
  assert.equal(
    flags[0]!.text,
    "Miss Buckingham Stussy had 4000 power against Rocks.D.Xebec's 5000 before the opponent answered; the log's battle line reads 4000 vs 7000.",
  );
});

test('a counter of yours on an attack that failed without it is flagged at the counter, with the log\'s powers', () => {
  // Turn 6: the opponent's Stussy attacks your Leader and you add a 2000 counter. Here Stussy has 4000, not 5000.
  const game = withLine(716, '[5000] vs', '[4000] vs');
  const flags = checkSimGame(game, lookup);
  assert.deepEqual(where(game, flags), [
    { turn: 6, line: "There's No Authority in the World: Activate Counter", rule: 'counter-on-failing-attack' },
  ]);
  assert.equal(
    flags[0]!.text,
    "Without your counters (There's No Authority in the World That Lasts Forever!!! +2000) it was 4000 against 5000; the log's battle line reads 4000 vs 7000.",
  );
});

test('a turn of yours ended with active DON!! for a Character in hand is flagged at End Turn, Events left out', () => {
  // Turn 5: you rest five DON!! to play Charlotte Linlin. Here two of those rests are left out, so two stay active.
  const lines = text.split('\n');
  for (const [at, move] of [[603, 'RZ1|101|1|Don|5|3|5|3|1|1|'], [605, 'RZ1|102|1|Don|5|4|5|4|1|1|']] as const) {
    assert.ok(lines[at - 1]!.startsWith(`${move}1|`), `line ${at} rests a DON!!`);
    lines[at - 1] = lines[at - 1]!.replace(`${move}1|`, `${move}0|`);
  }
  const game = readOptcgsimLog(lines.join('\n')).games[1]!;
  const flags = checkSimGame(game, lookup);
  assert.deepEqual(where(game, flags), [{ turn: 5, line: 'End Turn', rule: 'turn-end-with-play' }]);
  // The hand also holds There's No Authority in the World, an Event of cost 0, which is not named.
  assert.equal(flags[0]!.text, 'You ended turn 5 with 2 active DON!! and Kyo (cost 2) in hand.');
});
