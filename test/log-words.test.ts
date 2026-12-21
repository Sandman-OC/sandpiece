// The board's game log in plain words, as picked for Sandpiece after studying
// how OPTCGSim logs a game: the players are "You" and "The computer", each
// turn starts with one line under a heading that says whose turn it is
// ("Turn 3 · Your second turn"), and each battle's result is logged with both
// powers, then whether the attack failed, dealt damage or K.O.'d its target.
// The game is a real seeded game between two ready-made decks, played to its
// finish, read through the same snapshot the board receives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/engine/adapter.ts';
import { playOut } from '../src/engine/playout.ts';
import { deckFor } from '../src/game/decks.ts';
import { seatSnapshot } from '../src/game/host.ts';
import { boardLog, counterFromTrash, speak, type LogLine } from '../src/board/logWords.ts';
import { buildCatalog } from '../src/catalog/catalog.ts';
import { cards } from '../src/catalog/pool.ts';

const names = { me: 'Player', them: 'Computer', opponent: 'The computer' };
const catalog = buildCatalog(cards, null, null);
const catalogCard = (id: string | null) => catalog.find((c) => c.id === id);

function game() {
  const start = createMatch({
    seed: 'log-words',
    firstPlayer: 'south',
    players: {
      south: { ...deckFor({ kind: 'ready', id: 'red-aggro' }, 'a'), name: 'Player' },
      north: { ...deckFor({ kind: 'ready', id: 'yellow-trigger' }, 'b'), name: 'Computer' },
    },
  });
  const { match } = playOut(start, { seed: 'log-words', maxMoves: 3000 });
  assert.equal(match.state.status, 'finished', 'the seeded game plays to its finish');
  const snapshot = seatSnapshot(match);
  const lines = boardLog(snapshot.view.logs, snapshot.battles, names, counterFromTrash(snapshot.view.players, catalogCard));
  return { match, snapshot, lines };
}

const { match, snapshot, lines } = game();
const text = (line: LogLine) => line.text;

test('the engine sentences name the player "You" with the verb agreeing, and the computer "The computer"', () => {
  // Sentences as the engine writes them in this game's log.
  assert.equal(speak('Player takes the Counter step.', names), 'You take the Counter step.');
  assert.equal(speak('Player attaches 1 DON!! to Roronoa Zoro.', names), 'You attach 1 DON!! to Roronoa Zoro.');
  assert.equal(speak('Player accepted mulligan and redraws 5 cards.', names), 'You accepted mulligan and redraw 5 cards.');
  assert.equal(speak('Computer may block the attack.', names), 'The computer may block the attack.');
  assert.equal(speak("Computer may activate Sanji's [Trigger].", names), "The computer may activate Sanji's [Trigger].");
  assert.equal(
    speak('In the 1st Jo Ken Po round Player won the Jo Ken Po. Player: Rock. Computer: Scissors.', names),
    'In the 1st Jo Ken Po round you won the Jo Ken Po. You: Rock. The computer: Scissors.',
  );
});

test('no line of the log calls either player by the name the match was made with', () => {
  const named = lines.map(text).filter((t) => /\b(Player|Computer)\b/.test(t));
  assert.deepEqual(named, []);
});

test('each turn opens with one heading saying whose turn it is and one line for its draw and DON!!', () => {
  const headings = lines.map((l) => l.heading).filter(Boolean);
  // The player goes first, so the player's turns are the odd ones.
  assert.deepEqual(headings.slice(0, 5), [
    'Setup',
    'Turn 1 · Your first turn',
    "Turn 2 · The computer's first turn",
    'Turn 3 · Your second turn',
    "Turn 4 · The computer's second turn",
  ]);
  const opening = (turn: number) => lines[lines.findIndex((l) => l.heading?.startsWith(`Turn ${turn} `))]!.text;
  // Turn 1: the first player draws nothing and adds 1 DON!!; later turns draw 1 and add 2.
  assert.equal(opening(1), 'You add 1 DON!!.');
  assert.equal(opening(2), 'The computer draws 1 card and adds 2 DON!!.');
  const drawn = snapshot.view.logs
    .map((e) => e.turn === 3 && e.message.match(/^Player draws for turn: (.+)\.$/)?.[1])
    .find(Boolean);
  assert.equal(opening(3), `You draw ${drawn} and add 2 DON!!.`);
  // None of the engine's own turn-start lines stays.
  assert.deepEqual(lines.map(text).filter((t) => / enters (Refresh|Draw|DON!! phase|Main)\.$|from the DON!! deck to the cost area/.test(t)), []);
});

test("each battle's result is one line with both powers, then fails, damage or K.O.", () => {
  const resolved = match.state.eventHistory.filter((e) => e.type === 'battleResolved' && e.payload.result !== 'pending');
  assert.ok(resolved.some((e) => e.payload.result === 'ko'), 'the game has a K.O.');
  assert.ok(resolved.some((e) => e.payload.result === 'hit'), 'the game has damage');
  assert.ok(resolved.some((e) => e.payload.result === 'no_damage'), 'the game has a failed attack');
  for (const event of resolved) {
    const attack = snapshot.view.logs.find((e) => e.eventId === event.eventId && / attacks /.test(e.message))!.message;
    const [, attacker, target] = attack.match(/^(.+) attacks (.+)\.$/)!;
    const results = lines.filter((l) => l.id === `${event.eventId}:result`);
    assert.equal(results.length, 1, `one result line for ${attack}`);
    const { attackPower, defensePower, result } = event.payload;
    const outcome = results[0]!.text.split(' · ')[1];
    assert.equal(results[0]!.text.split(' · ')[0], `${attacker} ${attackPower} vs ${target} ${defensePower}`);
    if (result === 'ko') assert.equal(outcome, 'K.O.');
    // The last attack's Life was empty, so it took no Life card: it won the game.
    else if (result === 'hit') assert.match(outcome!, event === resolved.at(-1) ? /^final damage$/ : /^\d damage$/);
    else if ((attackPower as number) < (defensePower as number)) assert.equal(outcome, 'attack fails');
  }
  // The result line takes the place of the engine's own words for a failed attack.
  assert.deepEqual(lines.map(text).filter((t) => t === 'The attack does not deal damage.'), []);
});

test('the attack that wins the game is logged with its powers too', () => {
  assert.equal(match.state.finishReason, 'leaderDamage');
  const lastAttack = snapshot.view.logs.findLast((e) => / attacks /.test(e.message))!;
  const result = lines.find((l) => l.id === `${lastAttack.eventId}:result`);
  assert.ok(result, 'the winning attack has a result line');
  assert.match(result.text, / vs .+ · (\d damage|final damage)$/);
});

test("a Character's counter line gives the counter printed on the card used", () => {
  const counter = lines.map(text).find((t) => / counters with [^,]+ \(\+\d+\)\.$/.test(t));
  assert.ok(counter, 'a counter line with its amount');
  const [, card, amount] = counter.match(/ counters with (.+) \(\+(\d+)\)\.$/)!;
  const used = Object.values(snapshot.view.players).flatMap((p) => p.trash).find((c) => c.name === card)!;
  const printed = catalogCard(used.cardId)!.counter;
  assert.equal(Number(amount), printed);
});
