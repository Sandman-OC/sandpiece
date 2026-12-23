# Modding Sandpiece

A mod is a folder under `mods/` holding lethal puzzles, computer opponents
(bots) and decks, written in TypeScript and plain text. Sandpiece finds every
mod folder on its own: adding one changes no other file. The site lists a
mod's puzzles under **Puzzles** and its bots and decks under **Arena**, and
the command-line tools below read the same folders.

```
mods/
  my-mod/
    mod.json              what the mod is
    puzzles/*.ts          lethal puzzles, one per file
    bots/*.ts             bots, one per file
    decks/*.txt           decks, one per file
```

Every part but `mod.json` is optional. `mods/starter/` is a working example:
ten puzzles, a bot that plays at random and a deck.

## Commands

| Command | What it does |
| --- | --- |
| `npm run check:mods` | Loads every mod and lists each problem with the file it is in. |
| `npm run solve:puzzles` | Proves every puzzle can be won this turn against the best defence, and counts its winning lines. `-- --puzzles my-mod/first-hit` solves one. |
| `npm run arena -- --a my-mod/my-bot --b easy --games 40` | Plays seeded games between two bots and prints their win rates. `-- --list` names every bot and deck. |
| `npm run practice` | Checks the practice ladder's six rungs; see [`practice/README.md`](../practice/README.md). |
| `npm run dev` | The site, which picks up a new mod folder when it is reloaded. |

## `mod.json`

```json
{
  "id": "my-mod",
  "name": "My mod",
  "version": "1.0.0",
  "api": 1,
  "description": "Optional: a sentence about the mod."
}
```

`id` is lowercase words joined by hyphens and must match the folder's name.
`api` is the version of the mod API the mod is written for; this Sandpiece
reads API 1. A puzzle or bot is known everywhere as `<mod id>/<its id>`, such
as `starter/swords-drawn`.

## Lethal puzzles

A puzzle is a position in the middle of a game, on your turn, in your Main
Phase. You win it by winning the game before your turn ends; the opponent
answers every attack (blockers, counters, [Trigger]s) with the solver's best
defence, and the engine decides whether you won.

```ts
import { defineLethalPuzzle } from '@sandpiece/mod-api';

export default defineLethalPuzzle({
  id: 'swords-drawn',
  title: 'Swords drawn',
  summary: 'One DON!!, three attackers and a 2000 counter in the way. Two hits win.',
  difficulty: 1, // 1 to 5
  turn: { number: 6, youWentFirst: false },
  goal: 'win-this-turn',
  you: {
    leader: 'OP01-001',
    characters: ['ST01-008', 'ST01-009'],
    life: 2,
    don: { active: 1 },
  },
  opponent: {
    leader: 'ST03-001',
    hand: ['ST01-011'],
    life: 1,
    don: { active: 0 },
  },
  showOpponentHand: true,
  hint: 'Where your one DON!! goes matters.',
});
```

Each side (`you` and `opponent`) takes:

| Field | Meaning |
| --- | --- |
| `leader` | The Leader's card number, or `{ card, rested, don }` for a rested Leader or DON!! already on it. |
| `characters` | Up to 5 Characters: a card number, or `{ card, rested, don, playedThisTurn }`. A Character played this turn cannot attack unless it has Rush. |
| `stage` | A Stage card, optional. |
| `hand` | Cards in hand. |
| `life` | A number of Life cards, or a list of them, top card first. A number deals filler cards (below). |
| `don` | `{ active, rested, deck }`: DON!! cards active and rested in the cost area, and left in the DON!! deck (10 less those on the field when not given). |
| `deckTop` | Cards on top of the deck, top first, for effects that look at or draw them. |
| `deckSize` | Cards in the deck, 20 when not given; the rest below `deckTop` are filler. |
| `trash` | Cards in the trash. |

`turn.number` is the game's turn count, 3 or more, and `youWentFirst` must
agree with it: odd turns belong to the player who went first.
`showOpponentHand` decides whether the opponent's hand is face up on the
board, both for you and for a bot solving the puzzle.

The filler card is `OP04-014`, a cost 8 Character with no counter and no
[Trigger]: a filler card the opponent takes into hand from Life cannot stop
an attack, and it is too costly to play in a puzzle with fewer than 8 DON!!.

Every card must be one the engine has rules for, written as its own card
number (not an alternate printing's). Card names in comments help readers;
keep card text out of the mod.

### Checking a puzzle

`npm run check:mods` checks a puzzle's fields and asks the engine to set up
its position. `npm run solve:puzzles` then searches every line of your turn
against every answer the opponent has, and reports either the number of
distinct winning lines or that there is none. Two lines that make the same
moves in another order count once. The search weighs the moves the board
offers: every single card pick, and up to 8 picks of several cards at one
prompt. A puzzle with too many lines to search in time (over 200,000
positions) is reported as stopped; make the position smaller.

On the board, **Hint** shows the puzzle's hint and **Answer** shows a winning
line against the best defence, found by the same search.
While you play, the opponent answers each move with the same search: an
answer that stops your win if you slipped, else the one leaving you the
fewest winning lines. It never takes a hit that loses on the spot while
another answer keeps the game going, so a puzzle's counters get spent.

## Bots

A bot is asked for a move whenever its seat has one to make, and is told
only what that seat may know: its own hand and deck size, both boards, the
opponent's hand size, and any card turned face up. It never sees the
opponent's hidden cards or its own deck order.

```ts
import { defineBot } from '@sandpiece/mod-api';

export default defineBot({
  id: 'random',
  name: 'Random',
  description: 'Plays any legal move, picked at random.',
  choose({ moves, random }) {
    return moves[Math.floor(random() * moves.length)]!;
  },
});
```

`choose(context)` gets:

| Field | Meaning |
| --- | --- |
| `seat`, `opponent` | Which seat is the bot's (`south` or `north`) and which is the opponent's. |
| `moves` | Every move the bot may make now. Each has an `id`, a `label` such as "Attack with Nami at the Leader", and the engine `command` it sends. |
| `view` | The match as this seat sees it: every card it cannot see has the card number `HIDDEN_CARD`. |
| `board` | Both players' boards as this seat sees them, with every card's current power and cost. |
| `random()` | A number from 0 to 1 drawn from the game's seed, so a seeded game replays the same way. |
| `guess()` | A whole match filled in from the bot's view: every hidden card dealt from a guess. Each call deals a new guess. |

It answers with one of `moves`, or a move's `id`. For a prompt that asks for
a pick of cards, the moves list a few picks; the bot may instead answer with
a `resolvePrompt` command naming any pick the prompt allows. An answer that
is not a legal move, or an error thrown in `choose`, loses the game, and the
arena says why.

### Looking ahead

`sim` plays moves forward in a match from `guess()`:

| Function | Returns |
| --- | --- |
| `sim.toMove(match)` | The seat with a move to make, or null once the game is over. |
| `sim.moves(match, seat)` | That seat's legal moves. |
| `sim.play(match, move)` | The match after the move, or null when the engine refuses it. |
| `sim.finished(match)`, `sim.winner(match)` | Whether the game is over, and who won. |
| `sim.score(match, seat)` | The built-in hard level's score of a position for a seat: Life, hand and board, in power. |
| `sim.board(match, seat)` | A position's boards as one seat sees them. |

Each engine step takes several milliseconds, so a bot that looks ahead should
weigh a few hundred positions a move, not tens of thousands. The arena plays
the built-in hard and pro levels with a fixed number of simulated steps a
move, so a match of a few dozen games ends in minutes.

### The arena

The **Arena** view and `npm run arena` play seeded games between any two
bots: the built-in levels (easy, medium, hard, pro), Pro (sampling), the pro
level as it played before its tree search, and every mod's bots.
Games come in pairs, the same two decks and seed with the bots swapping seats,
decks and the first turn, so neither gains from the deck, seat or turn order
it was dealt. The win rate counts decided games and carries a 95% interval:
with few games the interval is wide, so play more games before trusting a
small difference.

## Decks

A deck file is a deck list in the deck builder's text form, one card a line,
with an optional first comment line naming it:

```
# Straw Hat rush
1xST01-001
4xST01-004
4xOP01-025
...
```

It must be a legal deck: a Leader, 50 cards, at most 4 of a card, in the
Leader's colours. The arena deals games from TCG Engines' six ready-made
decks and every mod's decks; `npm run arena -- --decks field` deals from the
saved tournament lists instead, and `--decks gauntlet` from one list for each
of the most played Leaders.

## Problems

A file with a problem is left out and the rest of the mod still loads. The
site lists each problem under **Mod problems** on the Puzzles and Arena
views; `npm run check:mods` prints them and fails. Every problem names its
file, for example:

```
mods/my-mod/mod.json: "id" is "mymod", but the folder is mods/my-mod; the two must match.
mods/my-mod/puzzles/first-hit.ts: you.characters[0]: ST02-001 is a leader, not a character.
mods/my-mod/decks/red-rush.txt: The deck has 4 cards besides the Leader; add 46.
```
