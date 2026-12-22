// OPTCGSim combat logs opened as replays, as the approved replay plan's
// second part asks. The test file is a real log OPTCGSim 1.42c saved from a
// Solo v Self session, committed with the owner's agreement: it holds two
// games, the first quit in turn 1 after a mulligan, the second played to the
// winning hit with no closing line. Its 52 turn-end snapshot blocks and 393
// count lines past each player's first were counted from the file itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plainText, readOptcgsimLog, type SimGame } from '../src/replay/optcgsim.ts';
import { simReplay as simReplayWith } from '../src/replay/optcgsim-board.ts';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards } from '../src/catalog/pool.ts';

const text = readFileSync(new URL('./fixtures/optcgsim-solo-1.42c.log', import.meta.url), 'utf8');
const log = readOptcgsimLog(text);
const [quit, won] = log.games as [SimGame, SimGame];
const catalog = buildCatalog(cards, null, null);
const simReplay = (game: SimGame) => simReplayWith(game, (id) => catalog.find((c) => c.id === id));

/** The index of the first step in `turn` whose line, card ids left out, reads `line`. */
function stepAt(game: SimGame, turn: number, line: string): number {
  const at = game.steps.findIndex((s) => s.turn === turn && plainText(s.line) === line);
  assert.ok(at >= 0, `turn ${turn} has a line "${line}"`);
  return at;
}

test('a log splits into its games at each Version is line, each with both Leaders, its turns and how it ended', () => {
  assert.equal(log.games.length, 2);
  assert.deepEqual(
    log.games.map((g) => ({ version: g.version, leaders: g.leaders, turns: g.turns, winner: g.ending.winner, ending: g.ending.text })),
    [
      { version: '1.42c.18', leaders: { 1: 'OP17-039', 2: 'OP17-039' }, turns: 1, winner: 2, ending: 'You quit in turn 1' },
      {
        version: '1.42c.18',
        leaders: { 1: 'OP17-039', 2: 'OP17-039' },
        turns: 13,
        winner: 1,
        ending: 'You won: a hit with no Life left (worked out from Life)',
      },
    ],
  );
});

test("every count line and every turn-end snapshot in the file matches the zones rebuilt from its moves", () => {
  for (const game of log.games) assert.equal(game.stopped, null);
  assert.equal(quit.countsChecked + won.countsChecked, 393);
  const checked = quit.snapshots.checked + won.snapshots.checked;
  const matched = quit.snapshots.matched + won.snapshots.matched;
  assert.deepEqual({ checked, matched, mismatch: quit.snapshots.firstMismatch ?? won.snapshots.firstMismatch }, { checked: 52, matched: 52, mismatch: null });
});

test('a count line that disagrees with the moves stops the game there and says why', () => {
  // The second game's count line after move 81, where you play Stussy: 1 Character, said here to be 2.
  const line = 'RZ1|CHK|81|1|37|6|1|5|7|3|1|0|1|0';
  assert.ok(text.includes(line), 'the count line is in the file');
  const changed = text.replace(line, 'RZ1|CHK|81|1|37|6|2|5|7|3|1|0|1|0');
  const game = readOptcgsimLog(changed).games[1]!;
  assert.equal(
    game.stopped,
    "The log's count line after move 81 says your Characters holds 2, but its moves give 1, so the replay stops before that move.",
  );
  assert.equal(game.steps.at(-1)!.line.text, 'Attack Fails');
  assert.equal(game.ending.winner, null);
});

test('a file that is not an OPTCGSim combat log is refused with a sentence', () => {
  assert.throws(() => readOptcgsimLog('{"format":1,"id":"a","commands":[]}'), { message: 'This file is not an OPTCGSim combat log.' });
  assert.throws(() => readOptcgsimLog(text.replaceAll('RZ1|HDR|1.42c|2|RZ1', 'RZ1|HDR|1.50|3|RZ1')), /zone set 3/);
});

test('one step per readable line, turns counted over the whole game, the log lines in the board words', () => {
  const { lines } = simReplay(won);
  assert.equal(lines.length, won.steps.length);
  const deploy = stepAt(won, 3, 'Deploy Stussy');
  assert.deepEqual(lines[deploy], { id: `sim-${deploy}`, text: 'You: Deploy Stussy', sourceCardId: 'OP17-054', heading: null });
  const opens = won.steps.findIndex((s) => s.turn === 3);
  assert.equal(lines[opens]!.heading, 'Turn 3 · Your second turn');
  const opponentOpens = won.steps.findIndex((s) => s.turn === 4);
  assert.equal(lines[opponentOpens]!.heading, "Turn 4 · The opponent's second turn");
  const battle = stepAt(won, 3, 'Rocks D. Xebec 5000 vs Rocks D. Xebec 7000');
  assert.equal(lines[battle]!.text, 'Rocks D. Xebec 5000 vs Rocks D. Xebec 7000');
  assert.equal(lines[battle + 1]!.text, 'Attack Fails');
  assert.ok(lines[battle + 1]!.id.endsWith(':result'), 'a battle result is drawn as one');
});

test("the board shows each step's zones from Sandpiece's catalog by card id", () => {
  const { steps } = simReplay(won);
  const deploy = steps[stepAt(won, 3, 'Deploy Stussy')]!.snapshot.view;
  const mine = deploy.players.south;
  assert.deepEqual(
    mine.characters.map((c) => [c?.cardId, c?.name]),
    [['OP17-054', 'Miss Buckingham Stussy']],
  );
  assert.equal(mine.leader.cardId, 'OP17-039');
  assert.deepEqual([mine.handCount, mine.lifeCount, mine.activeDon, mine.restedDon], [6, 5, 0, 3]);
  // Your own Life stays face down; the opponent's opens only with Show all cards.
  assert.ok(mine.life.every((c) => c.hidden));
  assert.ok(deploy.players.north.life.every((c) => c.hidden));
  assert.ok(steps[stepAt(won, 3, 'Deploy Stussy')]!.computerSide.life.every((c) => !c.hidden && c.cardId));

  const last = steps.at(-1)!.snapshot.view;
  assert.equal(last.status, 'finished');
  assert.equal(last.winner, 'south');
  assert.equal(last.players.north.lifeCount, 0);
});

test('Characters rest when they attack and stand at the start of their owner’s turn', () => {
  const { steps } = simReplay(won);
  const shiki = (at: number) => steps[at]!.snapshot.view.players.south.characters.find((c) => c?.cardId === 'OP17-048');
  const attacks = stepAt(won, 7, 'Shiki attacking Stussy');
  assert.equal(shiki(attacks - 1)!.rested, false);
  assert.equal(shiki(attacks)!.rested, true);
  assert.equal(shiki(stepAt(won, 8, 'Draw 1 Card'))!.rested, true, "it stays rested through the opponent's turn");
  assert.equal(shiki(stepAt(won, 9, 'Draw 1 Card'))!.rested, false);
  const battle = steps[attacks]!.snapshot.view.battle!;
  assert.equal(battle.attackerId, shiki(attacks)!.instanceId);
});

test('a card id Sandpiece does not have is shown by its number', () => {
  // P-998 is a card OPTCGSim lists that Sandpiece's catalog does not.
  const game = readOptcgsimLog(text.replaceAll('OP17-054', 'P-998')).games[1]!;
  const view = simReplay(game).steps[stepAt(game, 3, 'Deploy Stussy')]!.snapshot.view;
  assert.deepEqual(
    view.players.south.characters.map((c) => [c?.cardId, c?.name, c?.power]),
    [['P-998', 'P-998', null]],
  );
});
