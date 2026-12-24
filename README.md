# Sandpiece

A One Piece card game simulator to play against the computer, in the browser on a computer or
on an iPhone held sideways. It aims to hold every released card with its data (colour, series,
release), fair computer opponents that see only what their player could see, and practice modes
such as lethal puzzles.

The rules and card effects come from [TCG Engines](https://github.com/TheCardGoat/tcg-engines)'
One Piece engine (MIT), pinned as a Git submodule. Sandpiece adds the board, the deck builder,
the computer opponents and the practice modes around it.

## What is here so far

The project setup:

- A TypeScript, React 19 and Vite app shell that loads the card pool and shows how many cards it
  holds (3,037: 153 Leaders, 2,385 Characters, 444 Events, 54 Stages and the DON!! card). The
  pinned engine holds 2,819 of them; the rest are the newer cards in `src/sets/`.
- TCG Engines pinned at commit `6de59de1` in `vendor/tcg-engines`, read as TypeScript source.
- The card content check described below, run before every commit and every build.

The engine and the cards:

- An adapter over the engine (`src/engine/adapter.ts`): create a seeded match, list the legal
  moves for a seat, apply a move, and a player's view that hides what that player could not see.
- The card catalog (`src/catalog/`): every card with its printed data, set, release date,
  printings, block icon and ban status. See [The card catalog](#the-card-catalog).
- Two engine checks: every card played once, and 500 seeded computer games.

The card browser and deck builder:

- **Cards** (`#cards`): every card, searchable by name, number, type or text, and filtered by
  colour, card type, set, cost, power, counter, attribute, types, rarity, when it came out (a span
  of set codes, such as OP-05 to OP-10), Block Number and whether Standard allows it. Each card
  shows its set code (OP-01, ST-21, EB-05) and opens to all its data and every printing,
  alternate arts included. The app names sets by code and shows no release dates.
- **Decks** (`#decks`): a Leader plus 50 cards. The deck builder checks the deck as you build it
  and lists every rule it breaks, naming the cards. Decks are saved in the browser's local
  storage; the starter decks with a known exact list come ready-made. See
  [The deck builder](#the-deck-builder).

The board:

- **Play** (`#play`): a game against the computer. Choose your deck (a ready-made deck, a starter
  deck, one of your saved decks or a deck built for any Leader), the computer's deck and level,
  whether you go first or second, and a seed; restart the same seed to replay the same deal. The
  computer can also play a Leader's tournament lists, a different one each game. See
  [The board](#the-board).
- **Deck guide** (`#guide`): one deck read against its Leader's tournament lists, its cost curve
  and counters, its opening odds and its Leader's real matchups, opened by the Guide button in the
  deck builder or on Play's setup. See [The deck guide](#the-deck-guide).
- **Replays** (`#replays`): every game against the computer is kept in the browser, and its replay
  steps through it on the board, move by move or turn by turn. **Review…** weighs each of your
  decisions and marks it Best, Close or Costly with the better move. Your matchups counts your wins
  and losses against each Leader the computer played. It also opens OPTCGSim combat logs, with rule checks of your choices. See
  [Replays](#replays).

The cards released after the engine pin:

- EB-05, ST-37, ST-38, OP-18 and four new promotion cards: 218 cards in `src/sets/`, each with
  its effect written in the engine's own format and a test taken from its printed text. Later
  reprints of older cards in OP-18 and EB-05 count for the product they came out in. See
  [Adding a new set](#adding-a-new-set).

On an iPhone:

- Held sideways, the board, the card browser and the deck builder fit the screen; tap to pick a
  card and its move or target, press and hold any card to read it enlarged, and add Sandpiece to
  the home screen from Safari's Share menu. See [On an iPhone](#on-an-iphone).
- **Install on your phone** (`#install`), linked from the home page: the steps for an iPhone in
  Safari and for Android in Chrome, each with a drawing of where to tap.

Computer opponents:

- Four levels, easy, medium, hard and pro, that see only what their seat could see and run in
  a Web Worker. The board plays all four. See [Computer opponents](#computer-opponents).
- Pro guesses your hidden cards from a snapshot of recent tournament deck lists for your
  Leader. See [The field](#the-field).

Online:

- The site is on Cloudflare Pages behind a password screen, and this repository is copied to a
  public GitHub repository with CI. See [Putting Sandpiece online](#putting-sandpiece-online).

Practice:

- Lethal puzzles: set up a turn, find the win, and the defender answers with its best defence.
  Ask for a hint or the answer. Ten starter puzzles ship, each proven winnable.
- A bot arena that plays seeded games between any two bots and shows win rates, and a deck
  roulette that has one bot pilot the decks you pick against each other and ranks them.
- Mods: a folder in `mods/` adds puzzles, bots and decks with no other file changed. See
  [docs/MODDING.md](docs/MODDING.md), and [practice/](practice/README.md) for six steps from a
  first puzzle to a search bot that plays fair.

## Card text and images stay out of this repository

The cards, their text and their art belong to Bandai. TCG Engines' MIT licence covers its code,
not the cards. So Sandpiece reads card data from the submodule when it builds, and its own files
never hold:

- **card text:** any sentence of a card's effect or trigger text, 40 or more letters long once
  case and punctuation are set aside;
- **card images:** any image file, by its name or by its bytes;
- **copied card data:** any one file naming 100 or more different cards (a deck names at most 51).

`scripts/check-card-content.ts` checks every tracked file against the pinned card list and
fails if it finds any of these. It runs:

- before each commit, from `.githooks/pre-commit` (`npm install` points Git there);
- before each build, as the first step of `npm run build`;
- on demand with `npm run check:cards`.

Cards newer than the engine pin keep no text in the submodule or here, so the check also reads
the official card list's text that `npm run fetch:official` saves to `.cache/`.

It never passes without the card lists: if the submodule is not checked out, or `src/sets/`
holds cards and the official card list has not been fetched, it stops with exit code 2. A picture drawn for Sandpiece itself, such as an app icon, is let through by adding its
path to `.card-content-allow` after a person has looked at it.

## Getting started

You need Node 24 or later and Git.

```sh
git clone <this repository> sandpiece
cd sandpiece
git -c core.longpaths=true submodule update --init
npm install
npm run fetch:official
npm run dev
```

`npm run fetch:official` reads the official English card list (about a minute) and saves it to
`.cache/`, which is never committed. The card content check, `npm test` and the catalog's text,
block icons and newer cards' text need it; `npm run build` fetches it when it is missing. It also
saves the pictures of the cards newer than the engine pin and of the printings the catalog adds
from the official list in `.cache/card-images/` (about 345 MB, 15 minutes the first time),
fetching only the ones not saved yet.

TCG Engines holds paths longer than Windows' usual 260-character limit, so on Windows the
submodule needs `core.longpaths`. To keep it on for later updates, run
`git -C vendor/tcg-engines config core.longpaths true` once it is checked out.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app at a local address with live reload. |
| `npm run build` | Fetches the official card list if it is missing, runs the card content check, then builds the site into `dist/`. |
| `npm run typecheck` | Type-checks the app, tests and scripts, with the engine's sources. |
| `npm test` | Runs the unit tests with Node's test runner. |
| `npm run test:e2e` | Fetches the official card list if it is missing, builds the app and runs the Playwright journeys in desktop Chromium, in desktop WebKit and in WebKit at an iPhone's landscape size. |
| `npm run check:cards` | Runs the card content check on the files as they are on disk. |
| `npm run test:cards` | Plays every card in the pool once and fails on any engine error (about 25 minutes on 6 threads). |
| `npm run test:games` | Plays 500 seeded computer games, every Leader taking part, and fails unless all finish with no illegal move (about 40 minutes on 8 threads). |
| `npm run audit:bots` | Plays the board's 40 seeded audit games (seeds `rules-0` to `rules-39`) for each level and counts five poor choices; see [Choices no level makes](#choices-no-level-makes). |
| `npm run tune:score` | Fits Pro's position score to the results of Medium self-play games and prints the weights for `PRO_WEIGHTS` (about 9 hours for 1,000 games on 12 threads); `-- --gate` plays Pro with them against Pro with Hard's score. See [Pro's score](#pros-score). |
| `npm run test:bots` | Plays seeded games between two bot levels, seats swapped every other game, and fails on any illegal move, any game that does not finish, or when the first level wins half or fewer. |
| `npm run fetch:official` | Saves the official card list to `.cache/`: block icons, every printing's data and text, and the pictures of the newer cards and of the printings the engine lacks. `-- --if-missing` only reads the list again when a file is missing; pictures are always fetched only when missing. `-- --no-images` leaves the pictures out, as CI does. |
| `scripts/publish-github.sh` | Copies `main` to the public GitHub repository as one commit under the account's no-reply address, after the card content check and a scan for personal details and keys (`--dry-run` to check only). |
| `scripts/deploy-cloudflare.sh` | Builds the site and uploads it, with the password screen, to the Cloudflare Pages project `sandpiece`. |
| `npm run draft:cards` | Drafts a definition file for each card on the official list that the engine and `src/sets/` lack. See [Adding a new set](#adding-a-new-set). |
| `npm run list:effect-gaps` | Lists cards whose printed text the engine does not run, newer cards included when the official list is fetched. |
| `npm run check:mods` | Loads every mod in `mods/` and prints any error with the file it is in. |
| `npm run solve:puzzles` | Proves each puzzle has a winning line and counts the lines. `-- --puzzles <mod id>/<puzzle id>` solves one. |
| `npm run arena -- --a <bot> --b <bot>` | Plays seeded games between two bots in pairs, the bots swapping seats every other game so that each holds each deck of a pair and takes the first turn once, and prints win rates. `--decks field` deals from every saved tournament list, `--decks gauntlet` from the gauntlet, `--decks types` from the deck types. |
| `npm run arena -- --roulette --decks gauntlet --level medium` | The deck roulette: medium or hard plays both seats, each game pair draws two of the decks, and it prints each deck's record against each other beside its Leaders' tournament record, and a ranking. `--games` (56 by default), `--seed` and `--workers` as above. |
| `npm run fetch:field` | Reads the last 120 days of One Piece tournaments from Limitless's public API (about half an hour, at its limit of 50 requests in 5 minutes) and saves the published deck lists as the field in `src/field/`, with each event's match results counted Leader against Leader in `src/field/matchups.json`. `-- --days <n>` reads another span; `-- --results-only` reads only the match results for the saved snapshot's own window and leaves the lists as they are. See [The field](#the-field). |
| `npm run gate:field` | Plays 100 seeded games between held-out tournament lists and counts how often Pro's guesses at the other hand held the card played next, with the field and with the Leader-colour guess. |
| `npm run practice` | Runs the checks of the practice ladder against your work in `mods/practice/`. `-- 3` runs one rung. |
| `npm run test:practice` | Runs every rung of the practice ladder against the worked answers (about 4 minutes). |

`test:cards` and `test:games` take `--workers <n>` and `--out <file>` for a JSON report of every
card or game; `--cards OP01-016,ST01-012` or `--games 40` run part of them. `npm test` runs one
card of each kind and one game, so both checks run on every change; run them in full before a
release and after moving the engine pin.

`test:bots` takes `--a <level> --b <level> --games <n>` (default hard, medium, 200), `--mix` for
500 games across every pair of levels, `--steps <n>` to give every searching level a smaller
budget, `--seed`, `--workers`, `--first <n>` to continue a stopped run, `--decks gauntlet` to
deal from the gauntlet's tournament lists instead of a random deck for every Leader, and
`--out <file>`, which also keeps each game in `<file>.games.jsonl` as it finishes. Pro's and
pro-sampling's decisions are split by guess into `--split <n>` parts and merged, as the board
splits them across its workers: 12 by default, as on a desktop with 16 processors. `--a pro --b
pro-sampling` measures pro against its earlier search. A hard game takes several minutes and a
game of pro against pro-sampling at the default budgets about half an hour, so give it fewer
workers when other work shares the computer.

## The board

**Play** (`#play`) starts on a setup screen:

- **Decks:** TCG Engines' six ready-made decks, one per colour; the deck builder's starter decks;
  your saved decks once they have a Leader and 50 cards; or a deck built from the card pool for any
  standard Leader (the same deck for the same seed). A game keeps its own copy of each list, so
  restarting it replays the same decks even after a saved deck is edited.
- **Tournament lists for a Leader** (the computer's deck only): a Leader from the saved field
  (see [The field](#the-field)), the most lists first with each one's list count, and, for a
  Leader whose lists split into deck types, one of its types or any. Each game deals the
  computer one of those lists, picked from the seed, so **Restart this seed** deals the same list
  (`src/field/deal.ts`). **Each game** sets the variants: a real list as played, or a real list
  with 2 to 4 of its flex cards swapped. A flex card is one fewer than 90% of the Leader's lists
  run; each is swapped, all its copies, for a card the Leader's other lists run, more likely the
  more lists run it, or for a Leader with one list a card the lists of Leaders of its colours
  run. The swap is seeded and a swap the deck builder would refuse is not made. The list (its
  event, date and placing) and any swaps are named on the game-over dialog and in the replay,
  never while the game is played. These are ordinary games against the computer, kept as
  replays like any other.
- **Computer level:** easy, medium, hard or pro; see [The levels](#the-levels). Hard takes up to
  10 seconds over a move it has to think about and pro up to 30.
- **You go:** first or second.
- **Seed:** fixes every shuffle and every computer choice. The board shows it, and **Restart this
  seed** deals the same game again.
- **Suggestions:** off unless you turn it on, here or with the **Suggestions** switch in the top
  bar during a game (in the side panel on an iPhone); see [Suggested plays](#suggested-plays).

The board shows both Leaders, up to 5 Characters and the Stage on each side, each side's DON!!
(active, rested and left in the DON!! deck), Life, deck and trash counts, your hand face up and the
computer's hand as backs. Pick a card with a gold edge to see its moves; with an attacker picked,
the cards it can attack are edged in red and a click attacks. Whenever the engine asks you
something (effect targets, a pick from the top of your deck, an order for cards, a blocker, a
counter, a [Trigger], a choice of options) the middle strip asks it. Point at any card you can see
to read it in full beside the board, or press and hold it (or right-click it) to see it enlarged
over the board; the game log is below the card.

- **Turns:** the top line names the game turn and whose own turn it is ("Turn 2 · Your first
  turn"). On each player's own first turn the board says that neither player may attack then.
- **Battles:** while an attack is open, a red arrow runs from the attacker to its target with
  each side's power on a badge (the target's with the counters given so far), and the middle
  strip names the step in large type: Attack, Block step, Counter step, Damage step or Trigger.
- **Game log:** it names the players "You" and "The computer" ("The opponent" in a puzzle), heads
  each turn with whose turn it is ("Turn 3 · Your second turn"), and gives each turn's start one
  line ("The computer draws 1 card and adds 2 DON!!."). Each battle ends with a line giving both
  powers and the result ("Nami 5000 vs Roronoa Zoro 7000 · attack fails", "· 1 damage" or
  "· K.O."), and a Character's counter line gives the counter it added. The engine's own words
  are rewritten on the page (`src/board/logWords.ts`); the powers come from the engine's
  public record of each battle, which the game worker adds to the snapshot.
- **Counters:** a Character counter goes to the attacked card unless you pick your Leader or
  another of your Characters for it.
- **Concede…** in the top bar asks once more, then ends the game as a loss.
- **Watch replay** on the game-over dialog opens the game's replay; see [Replays](#replays).

### Suggested plays

With **Suggestions** on, a panel above the card zoom shows, on each of your turns and prompts,
what Sandpiece's Pro would do in your place. It says so: these are Pro's view, not a proven best
(see [No bot is provably optimal](#no-bot-is-provably-optimal)).

- **Their deck:** when the computer's Leader has saved tournament lists, each of its deck types
  (named by the cards that mark it, see [The deck guide](#the-deck-guide)) with its number of lists
  and its share, weighted by how well each of its lists explains the cards of theirs you have
  seen. The cards counted are
  the ones the page remembers for your seat, as it does for pro (see
  [What a bot is shown](#what-a-bot-is-shown)), so a card that went back to their hand still
  counts. A type at 90% or more is marked **Confirmed**. When no tournament list holds what you
  have seen (a deck built off the usual lists), the panel says the cards fit no tournament list well
  and the shares say only which type the deck is least unlike.
- **Your plays:** the top 3 moves from Pro's search run for your seat from your seat view only,
  each with in how many of Pro's 12 guesses at the cards you cannot see it scored best, and its
  average value over the search, from 0 (a loss) to 1 (a win). A Character played into any open
  slot counts as one play. The top play's card, or its attacker, gets a dashed blue edge on the
  board. The list fills in as the search runs and says **Still searching…** until it ends.
- **By deck type:** while no type is confirmed, and the types' best moves differ, the best move
  in the guesses dealt from each type.

The search runs on the page's bot workers while you think, never while the computer chooses
its move, and stops as soon as you move. If a bot worker serving only the panel fails, the panel
says so and the game plays on; turning Suggestions off and on starts new ones. A game in which the panel showed plays is marked
**With suggestions** in Replays. Suggestions are not offered in puzzles or OPTCGSim replays.

How it is built:

- The engine runs in a Web Worker (`src/game/worker.ts`, around `src/game/host.ts`). The page
  only ever receives a snapshot built from your player view: your hand, both boards, the trash and
  the counts, never the computer's hand, either deck's order or face-down Life. Log lines that are
  not public keep their card ids only when they are yours.
- The computer is one of the bots below, run in the game's worker (`src/game/computer.ts`). It
  gets its own seat's view and its legal moves, nothing more. For pro, the page also starts one
  bot worker per spare processor and hands the game worker a message port to each, which splits
  pro's search across them; the page never sees what passes through the ports.
- Effects the engine cannot run are settled at once, as TCG Engines' own bot games do.
- Card pictures load from each card's image link; the newer cards' pictures come from the app
  itself (see [Adding a new set](#adding-a-new-set)). `public/sw.js`, a service worker, keeps every
  picture once it has loaded, so a card seen once shows again without the network. A card whose
  picture cannot load is drawn with its name, cost and power.
- `?pace=0` in the address (`/?pace=0#play`) plays the computer's moves at once instead of half a
  second apart; the Playwright journey uses it.

## Replays

Sandpiece keeps every game against the computer in the browser's local storage, one entry per
game under `sandpiece:replay:<id>`, about 8 KB a game. The game worker keeps a record of it
(`src/replay/record.ts`): a format number, the Sandpiece version that played it, the settings (seed,
both deck lists as dealt, level, who goes first) and every command both seats applied, in order.
The page saves it after every move, so a game whose tab closed is kept too, marked unfinished; the
result is added when the game ends. The computer's moves are kept rather than asked for again,
because Hard and Pro search against a clock and would not choose the same move twice.

**Replays** (`#replays`, in the top menu) lists the games newest first: the date, both Leaders, the
level, the result (or Unfinished) and the number of turns. A game in which suggested plays were
shown is marked **With suggestions**. It keeps the newest 50; star a game to
keep it past them. Each game can be downloaded as a `.json` file and deleted, and **Open a replay
file** opens a downloaded file, on any device.

The viewer (`#replays/<id>`) makes the match again from the record's settings and applies its
commands one by one in a Web Worker (`src/replay/rebuild.ts`), keeping your view after each. It
draws each step on the board with no moves to make; pointing at a card, holding it and opening a
trash still work. The replay bar under the board has **Start**, **Turn back**, **Move back**,
**Move on**, **Turn on**, **End** and "Step N of M". The game log shows the lines up to the step,
the newest marked, and the top line names the turn. The computer's side shows what you saw then;
**Show all cards** turns its hand face up and opens its Life to read. The hand stays as short as
card backs: each card shows its cost and the start of its name in place of its picture, and
pointing at it reads it whole. When the computer played a tournament list, the bar names it.
On a computer the board stays above the bar: a hand too long for one row keeps to it, each card
overlapping the one before by as much as the row needs, and the name of the card on top of a
trash keeps to two lines.

**Your matchups**, above the list, counts your games won and lost against each Leader the
computer played, by level, from the replays kept (`src/replay/matchups.ts`); draws and
unfinished games are left out.

If this version of Sandpiece refuses a recorded command (the engine or a card's effect changed
since the game was played), the replay stops at the step before it and says it came from an older
version. A record of a newer format than this version reads is refused with a sentence saying so.

### Replay review

**Review…** at the head of the side panel, above the card zoom, weighs each of your decisions
again (on a phone the panel opens from **Log**). It offers two depths:

- **Quick review** (about 5 minutes a game): the five rule checks of
  [Choices no level makes](#choices-no-level-makes) and Hard's search of each decision, one
  decision to each of the page's bot workers at a time. Hard's search plays every move it weighs
  to the end of your turn in 4 guesses at the cards you cannot see, and here it also weighs your
  answers in the computer's turn (a counter, a block, a trigger), played to the end of that
  turn. Its guesses at the computer's deck are dealt from the tournament lists for its Leader, as
  Pro's are.
- **Deep review** (about 20 minutes): the rule checks and Pro's search, the same search the
  Suggestions panel runs (see [Suggested plays](#suggested-plays)), each decision split across
  every bot worker.

A decision is reviewed when you had more than one move. The game is played again from the
record, with your seat's memory of the computer's cards kept as the live game kept it, so each
search reads only what you could see or had seen then: **Show all cards** changes nothing it says.
Your move is always weighed, even when the rules or the search's limit of moves would leave it
out. It is marked against the best move the search found, on the search's scale from 0 (a loss)
to 1 (a win):

- **Best:** the search's best move, or one it scored at least as well;
- **Close:** below the best by at most 0.05;
- **Costly:** below it by more than 0.05;
- **Not weighed:** nothing to weigh (a quick review does not search the redraw), or no guess
  finished within the budget.

A move that breaks one of the rule checks is named too. Moving on to the step your move reached
shows its mark, your move, the better move and one sentence, and **Previous flagged** and **Next
flagged** go to the moves marked Costly or that broke a rule check. The summary reads like "Best
31, Close 9, Costly 4". The review runs in the background with its progress shown, and **Stop**
keeps the decisions it has reviewed: **Review again…** then offers to continue it, and the other
depth starts again. The review is saved with the replay after every decision (record format 2; a
format 1 record opens as one with no review), and a downloaded file carries it. An OPTCGSim log
gets rule checks instead (see [Rule checks on OPTCGSim logs](#rule-checks-on-optcgsim-logs)).
`?reviewsteps=<n>` in the address gives every decision
that many simulated moves with no time limit, so a review gives the same marks on any computer;
the Playwright journey uses it.

The 0.05 line is about a 1,000-power swing or a card in hand in the middle of the scale, where
the score's slope is steepest (`src/bots/tree.ts` turns Hard's score into a value). It was set
on fixture games: four seeded games of the board's ready decks against Medium, the player's
seat played by the medium bot with one move in four made at random instead.

Quick, at 400 simulated moves a decision, marked 12 of the 44 random moves Costly and 18 of the
bot's 123 own moves (27% against 15%); half the random moves were Best, as a random move often is
when there are few to choose from. Deep, at 1,200 simulated moves a decision on two of the games,
marked 8 of 19 random moves Costly and 9 of the bot's 48 (42% against 19%). A lower line flagged
many more of the bot's own moves, and a higher one let most random moves through, so both depths
keep 0.05.

`test/review.test.ts` reviews a fixture game in which the medium bot once attacked into a
stronger card (`test/fixtures/replay-poor-attack.json`) and checks that the attack is flagged
and that a review at a fixed step budget gives the same marks twice.

### OPTCGSim logs

**Open an OPTCGSim log** on the Replays page (or a `.log` file dropped on the page) reads a combat
log saved by the OPTCGSim desktop simulator, which keeps them in its `CombatLogs\AutoSaved` folder.
The browser reads the file; nothing is sent anywhere. The page keeps the open file for the tab
only, so it is gone when the tab closes. The reader (`src/replay/optcgsim.ts`) reads the format of
OPTCGSim 1.42c (zone set 2) and refuses another zone set with a sentence naming it.

A file holds each game played since the simulator started; the reader splits it at each
`Version is` line and lists every game with both Leaders, the number of turns and how it ended.
When the file says nobody won, conceded or quit, the result is worked out from Life (a hit landing
with no Life left), or the list says the file ends unfinished in that turn.

The viewer (`#replays/optcgsim-<n>`, `src/replay/optcgsim-board.ts`) draws one step per readable
line of the log with the card moves that go with it, on the same board and replay bar. Player 1 is
you (the south side). Cards come from Sandpiece's own catalog by card number; a number Sandpiece
does not know shows on a blank card face. After every card move the log writes the ten zone counts
of that player; the reader checks each one against its own moves, and at the first that disagrees
the replay stops before that move and says which count it was. The test file
`test/fixtures/optcgsim-solo-1.42c.log` is a real log of two games (393 count lines, 52 turn ends).

#### Rule checks on OPTCGSim logs

A log lists card moves, not Sandpiece's engine moves, so no search can weigh another play in it.
Instead the **Review** at the head of the side panel (on a phone, under **Log**) checks your
choices, player 1's, when the game opens (`src/replay/optcgsim-checks.ts`), reading the log's
attack, block, counter and battle lines, the zones the reader rebuilt and the catalog's printed
costs, types and [Blocker]s. It flags four of the review's rule checks:

- **Attack into more power:** your attacker's power, your own boosts in the battle counted, was
  below the target's before the opponent answered: the battle line's powers less what the
  opponent's lines added (counters and other boosts) or took off your attacker.
- **Counter not needed:** the attack failed with one of your counters fewer, the battle line's
  defending power less that counter's amount.
- **[Blocker] not used:** an attack hit your Leader while a Character of yours with [Blocker]
  stood and did not block.
- **Turn ended with a play left:** your turn ended with as many active DON!! as the printed cost
  of a Character (with a free slot) or a Stage (with none out) in your hand.

The summary reads like "Flagged 2: 1 counter not needed, 1 [Blocker] not used", and **Previous
flagged** and **Next flagged** go to the flagged steps: the attack, the counter, the hit or the End
Turn line. Each flag says what the log showed, such as "Miss Buckingham Stussy had 4000 power
against Rocks.D.Xebec's 5000 before the opponent answered; the log's battle line reads 4000 vs
7000." A check the log cannot settle is skipped, never guessed: a blocked attack (the battle line gives the blocker's
power, not the first target's), a counter whose amount no line gives, a hit in a turn whose lines
or attacker's text speak of [Blocker] or [Unblockable], and a card the log never named. Events are
not checked at a turn's end, since the log cannot show whether a [Main] Event's effect had
anything to take, and printed costs are read without the effects that change them.

`test/optcgsim-checks.test.ts` checks the flags on the test log against a hand-checked list: none
of player 1's choices, and the other seat's [Blocker] left standing through three hits. Copies of
the log with one battle number or two DON!! rests changed check the other three flags.

## On an iPhone

Sandpiece is laid out for an iPhone held sideways: any window wider than it is tall and at most
500 pixels high gets the phone layout (`COMPACT_QUERY` in `src/ui/touch.ts`; the stylesheets
repeat the same media query).

- **Sections** move from the top bar to a narrow rail on the left, so every view keeps the
  screen's whole height. Content stays clear of the notch and the home indicator.
- **Board:** cards shrink so both sides, the middle strip and your hand fit with nothing to scroll,
  in every phase and turn: the top bar leaves out the seed, so the status line keeps to two lines.
  The opponent's hand, when a puzzle or a replay shows it face up, stays as short as card backs:
  each card shows its cost and the start of its name in place of its picture, and holding it
  reads it whole. Tap a card with a gold edge to see its moves, then tap a move, or a red-edged
  card to attack it. Press and hold any face-up card for about half a second to see it enlarged
  with its full text; a tap anywhere closes it, and holding a card never plays or picks it. A
  prompt opens over the computer's side, so your own side stays in view. **Log** opens the seed,
  the card zoom and the game log over the right of the board, with the **Suggestions** switch at
  its head. With Suggestions on, **Plays** takes the Log button's place and opens the suggested
  plays there, above the game log. Held upright, the board asks you to turn the phone sideways.
- **Replays:** the replay bar sits under the board on one line, and the middle strip keeps to one
  line, so every card stays clear of the bar. **Log** opens the review at the head of the panel,
  above the game log.
- **Cards:** the filters fold behind a **Filters** button beside the search box, which counts the
  filters in use. A card's detail shows its picture beside its data.
- **Decks:** your decks, the open deck and the cards to add sit side by side, each scrolling on its
  own.

To install it, open the site in Safari and tap the Share button (on iOS 26 it sits behind the
**…** button beside the address bar), then scroll down to **Add to Home Screen** and leave **Open
as Web App** on. The app's own **Install on your phone** page (`src/ui/InstallGuide.tsx`, linked
from the home page) gives these steps and Android Chrome's, each with a drawing made for
Sandpiece in the page itself rather than an image file.
A Home Screen app keeps its own cookies apart from Safari, so the published site asks for its
password once in Safari and once more the first time the Home Screen icon opens. On Android, an
installed app shares Chrome's cookies, so it opens signed in.
`public/manifest.webmanifest` and the touch icon in `index.html` give it its name and icon, and it
opens full screen and sideways. Full screen, the status bar is drawn over the page
(`black-translucent` in `index.html`), so held upright the top bar starts below the status bar.
The icon is drawn in `public/icons/icon.svg`;
`node scripts/render-icons.mjs` renders the PNG sizes from it with Playwright's Chromium.

To try a build on a phone on the same network as your computer:

```sh
npm run build
npx vite preview --host
```

and open the Network address it prints. The service worker that keeps card pictures only runs
on a secure address (HTTPS or `localhost`), so over a local network address pictures load from
the network each time.

Safari treats a plain `http://` local network address more strictly than other iPhone browsers.
If it will not open the address, check two settings: where Settings > Privacy & Security > Local
Network lists Safari, it must be on; and with Settings > Apps > Safari > **Not Secure Connection Warning**
on, Safari can refuse plain HTTP addresses. An HTTPS address avoids both.

## Putting Sandpiece online

The site is static files on Cloudflare Pages, in the Pages project `sandpiece`
(https://sandpiece.pages.dev), and the code is copied to a public GitHub repository. Both are
made from `main`.

### The password screen

The cards are Bandai's, so the site is not open to everyone: every request first meets the
password screen in `functions/_middleware.ts`, a Pages Function that Cloudflare runs before
serving any of the site's files. Its logic is in `src/gate/gate.ts`.

- The password is the Pages project's encrypted secret `SITE_PASSWORD`. It is compared only on
  Cloudflare and is in no file here or in the built site.
- The right password sets a session cookie for a year: its expiry time signed with HMAC-SHA-256,
  keyed by the password. Changing the password ends every session.
- Without a session, every address answers with the password screen and nothing of the app,
  its card data or its card pictures. The web app manifest and the app icons load without one,
  so Add to Home Screen works from the password screen too.
- With no `SITE_PASSWORD` set, the site answers 503 to everything.
- The free plan runs Functions at most 100,000 times a day, refused requests included. The
  project is set to fail closed, so past that limit the site shows Cloudflare's error page to
  everyone, the owner included, until the count resets at midnight UTC. Pages' default, fail
  open, would serve the site's files without the password instead.
- There is no limit on how many passwords can be tried, so choose one that is not short.

`npm run dev` and `vite preview` serve the app without the password screen. To try the screen
on your computer, build and run the site under Cloudflare's local runtime with a password of
your own:

```sh
npm run build
npx wrangler@4.176.0 pages dev dist --binding SITE_PASSWORD=<a password to try>
```

### Putting a new version online

From Git Bash, in a clean checkout of `main` with the submodule and the official card list
fetched:

1. `scripts/publish-github.sh` copies `main` to GitHub. It makes one commit holding exactly
   `main`'s files, with the subject of `main`'s newest commit and the GitHub account's name and
   no-reply address, so local identities never go out. It runs the card content check and scans
   the files for keys, tokens, home folder paths and every email address in the local history
   first, and stops if it finds any. The push is never forced. Extra patterns that must not be
   published, such as people's names, go one a line in `.git/info/publish-deny`.
2. `scripts/deploy-cloudflare.sh` builds the site and uploads `dist/` and `functions/` with
   `wrangler`, signed in with `npx wrangler login`.

The public repository's CI (`.github/workflows/ci.yml`) runs the card content check, the type
check, the unit tests and the build on every push to `main`, with the card lists but no card
pictures.

### Setting it up the first time, or changing the password

1. `npx wrangler@4.176.0 pages project create sandpiece --production-branch main`
2. `node scripts/pages-fail-closed.mjs` sets the project to fail closed and reads the setting
   back (`--check` only reads it). wrangler has no command for this, so the script calls
   Cloudflare's API with wrangler's sign-in.
3. `SITE_PASSWORD=<the password> node scripts/set-site-password.mjs` sets the secret. The script
   hands the password to `wrangler` on its standard input, so it is never on a command line.
   Typing it on your own command line still puts it in your shell's history.
4. `scripts/deploy-cloudflare.sh`: a deployment takes the project's secrets as they are when it
   is made, so deploy again after changing the password.

## How the engine is wired in

TCG Engines is a pnpm workspace whose packages import each other by `@tcg/*` names and are not
published. Sandpiece reads them as source instead:

- `scripts/tcg-packages.mjs` maps each `@tcg/*` name to its entry file in the submodule, two
  names to engine files the adapter uses directly (`@tcg/op-engine-shared` and
  `@tcg/op-engine-state`), and `@sandpiece/engine-fixes` to the helpers the engine fixes below
  splice into the engine's files (`src/engine/engine-fixes.ts`);
- Vite reads that map as aliases, and `tsconfig.json` lists the same paths for type checking;
- Node (tests and scripts) loads `scripts/tcg-resolve.mjs` first, which resolves the same names
  and the engine's extensionless and `.js` imports to its `.ts` files.

The engine's own dependencies (`immer`, `mutative`, `zod`) are installed in this project.

### Engine fixes

`scripts/engine-patches.mjs` holds fixes for engine defects that freeze or badly slow a game and
are not fixed upstream yet. Each replaces one exact passage of an engine file as the file is read: Node applies
them in `scripts/tcg-resolve.mjs`, and Vite in `vite.config.ts`, for the page and the board's
worker. The submodule itself stays as pinned, and type checking reads it unpatched.

- **Self-aimed permanent modifiers** (`effects/permanent.ts`): the conditions of an effect that
  changes only its own card's cost or power, such as OP16-005 Thatch's cost in hand, are read only
  for that card. The engine read them for every card's cost and power, and beside a power modifier
  whose conditions read cost (OP17-082 Sanji) the two lookups started each other again for every
  Character out: playing Thatch beside Sanji ran for minutes. It now returns in under a second
  (`test/engine-patches.test.ts`).
- **One fingerprint per settling pass** (`engine/continuous-cost.ts`): every read of a settled cost
  or power checks the settlement against a JSON copy of the game, its fingerprint. Working out base
  powers for one settling pass read every card, so it worked out the fingerprint once per card; it
  is now kept for that read-only pass. In a 40-card position, declaring an attack worked it out 142
  times without this fix and 25 with it (`test/engine-patches.test.ts`).
- **Fingerprints from plain copies** (`engine/continuous-cost.ts`, `effects/permanent.ts`): a
  command runs on an Immer draft, and reading the whole draft through Immer's proxies made each
  fingerprint take about 1.6 ms, hundreds of times a move on a board of cost-changing cards. The
  fingerprint and the list of cards that set costs now read a plain copy, and the text of the
  frozen parts it shares with earlier positions is reused. The text stays the engine's own, a
  command's writes included (`test/engine-patches.test.ts`). Each settling pass also works out its
  power dependencies once and makes the lists its steps read once. In a saved position with 19
  legal moves, beside Characters that change costs, applying all of them took 1.2 s instead of
  3.6 s, and every move led to the same state. 30 seeded games between decks of such cards
  passed through the same states as before in 39% less time.

If a patch's passage is no longer in its file, loading the engine stops with the patch's name.

To move the pin, check out another commit in `vendor/tcg-engines`, run every check, and commit
the new submodule commit with what changed. Check each engine fix against the new source first:
drop it once the engine fixes the defect itself, and update its passage if the code moved.

TypeScript checks every engine file the app imports, and the engine's sources do not pass this
project's stricter settings. `npm run typecheck` therefore fails only on errors in Sandpiece's own
files and counts the engine's.

## The engine adapter

Everything else talks to the engine through `src/engine/adapter.ts`:

- `createMatch({ seed, players, firstPlayer? })` starts a match. Every shuffle and random choice
  comes from the seed, so the same seed and the same moves replay the same game. Without
  `firstPlayer` the players settle it in setup with Jo-Ken-Po, as the rules have it.
- `legalMoves(match, seat)` lists the moves a seat may make now, each with an engine command.
  When a prompt asks for a pick of cards, the moves are picks the engine accepts: every single
  pick, and up to 8 picks of several cards. `chooseMove` builds any other pick.
- `applyMove(match, move)` returns the next match, or the same match with a reason when the engine
  refuses it.

The adapter also keeps three rules the pinned engine leaves to its caller:

- **A sixth Character** (rule 3-7-6-1): with 5 Characters out, a Character is still offered; the
  engine then asks which Character to trash.
- **The redraw order** (rule 5-2-1-6): the player going first decides on a redraw before the other
  player is offered it.
- **Where a counter goes** (rule 7-1-3-1-1): the engine gives a Character counter to the attacked
  card. A move whose command carries `counterTargetId` gives it to the defender's Leader or
  another of their Characters for that battle instead.
- `playerView(match, seat)` is what that seat may know: its own hand, both boards, the trash and
  the counts, never the other hand, either deck's order or face-down Life.

`src/engine/decks.ts` builds a seeded, rule-legal deck for any Leader, and
`src/engine/playout.ts` is a seeded computer player that picks among the legal moves. The two
engine checks use them.

## The card catalog

`src/catalog/` builds one record per card from the pinned pool when the app loads: number, name,
type, colours, cost, power, counter, Life, attributes, types, effect and trigger text, set code and
name, rarity, every printing (alternate arts and reprints) with its image link, release date,
block icon and ban status.

- **Release dates:** TCG Engines leaves them empty, so `src/catalog/sets.ts` lists each product's
  English name, release date and page from the official site. EB-04 cards came inside OP-14 and
  OP-15 and take the date of the one they were in; promotion cards have no single date. The app
  only orders sets by them (`SETS_BY_RELEASE`) and shows each set by its code.
- **Block icons** are printed on each printing, and only the official card list gives them.
  `npm run fetch:official` saves them to `.cache/official-cardlist.json`, which is never committed
  because it names thousands of cards. Without it the catalog builds with block icons empty.
- **Printings the engine lacks:** TCG Engines lists only some printings of each card, so the
  catalog adds every other printing the official card list has for a card in the pool
  (`src/catalog/official-printings.ts`), such as the Tournament Pack Vol.3 art of ST01-007 Nami
  (`ST01-007_p2`). Each counts for the set of the product it is listed under (`P` for promotion
  cards, the card's own set for other products) and is named by that product when its set does
  not say it, as in "Tournament Pack Vol.3". They are read from `.cache/official-cards.json` when
  the app builds, never written to a file: hundreds of them in one file would be a copied card
  list. Their pictures are saved and served like the newer cards' (see
  [Adding a new set](#adding-a-new-set)). Without the official list only the engine's printings show.
- **Bans:** `src/catalog/banlist.ts` holds the official banned cards and banned pairs, with the
  date each took effect and its source page.
- **Regulations:** `src/catalog/regulation.ts` holds which sets each official regulation allows,
  by set code. See [Standard and Extra](#standard-and-extra).

## Standard and Extra

From 1 April 2026 official tournaments use two regulations
([Introduction of the Block Number System](https://en.onepiece-cardgame.com/topics/013.php)):

- **Standard** allows only cards whose Block Number is in the current window: Blocks 2 to 5
  from April 2026 to March 2027, Blocks 3 to 6 from April 2027 to March 2028. Block X cards are
  always allowed.
- **Extra** allows every Block.

Before 1 April 2026 every card was allowed. The ban list applies under both.

A card's Block Number is its set's, kept in `SET_BLOCKS` by the code printed on the product
(OP-01, ST-21, EB-02). The official
[Block Number updates](https://en.onepiece-cardgame.com/news/blockicon-card.html) give some card
numbers their own: Block X for Super Parallel Rare card numbers and Block 4 for a list of older
cards. These and the OP-05 cards printed as Block 2, while the rest of OP-05 is Block 1, are in
`src/catalog/regulation-cards.ts`; promotion cards, by number, are in
`src/catalog/regulation-promos.ts`. Checked against the block icons on the official card list,
the stored Block Numbers match all 2,741 cards it prints without an update, and differ only on
the 44 cards the updates move.

## The deck builder

`src/deck/` holds the deck rules, apart from the screens:

- `legality.ts` checks a deck rule by rule: one Leader, 50 other cards, only Characters, Events and
  Stages in the main deck, at most 4 of a card number (alternate arts count together, and a card
  whose text allows any number is let through), every card sharing a colour with the Leader, the
  Leader's own deck rules, the ban list and banned pairs, and the regulation the deck is built for.
  Each broken rule comes with the reason and the cards; cards a regulation leaves out are grouped
  by set code and Block, as in `ST-01 (Block 1): ST01-001`. Under the regulation choice, the deck
  builder lists the set codes Standard allows (`standardSetSpans` in `regulation.ts`).
- `text-list.ts` reads and writes the deck list text most tools share, one card a line as in
  `4xOP01-016`, the Leader as `1x` and its number. It also reads `4 OP01-016`, `4 x OP01-016` and a
  card name after the number, and reports by line what it could not read.
- `starters/` holds one starter deck list a file. Only products whose exact copies a public list
  gives are there: ST-01 to ST-05, ST-15 to ST-22 and ST-30, from
  [Limitless](https://onepiece.limitlesstcg.com/cards), with ST-02 as the official notice corrected
  its packaging.
- `storage.ts` keeps saved decks in the browser's local storage under `sandpiece.decks.v1`.

## The deck guide

`src/guide/` reads one deck against the saved field ([The field](#the-field)) and the catalog's
printed numbers, with no card text. The Guide button in the deck builder opens the deck on screen,
and Play's setup opens your chosen deck (a deck built for any Leader is the one the seed deals).
The address holds the Leader and the deck, as in `#guide/OP17-039/4xOP17-040,...`, so a reload or a
shared link brings it back; `#guide/<Leader>` shows a Leader's lists with no deck. It shows:

- **Against the tournament lists:** how many lists the Leader has, the cards every list runs, the
  cards at least half the lists run that the deck lacks, and the cards it runs that a quarter of the
  lists or fewer do, each with how many lists run it, their copies where they do, and the deck's
  copies. It names the deck type ([deck types](#the-field)) whose lists are nearest the deck, by
  the copies that differ.
- **Cost curve and counters:** cards at each cost, 10 and above together, and the counter total
  (the sum of printed counter values, with how many cards carry one), beside the lists' average.
- **Opening odds:** the chance a 5-card hand holds at least one 1-cost or 2-cost Character, by the
  hypergeometric law, and the same with the redraw, which deals 5 fresh cards from the whole deck.
- **Matchups:** the Leader's wins and losses against the 8 most played other Leaders from
  `src/field/matchups.json`, with the rate and its 95% Wilson interval over decided matches; ties
  and double losses are left out, and fewer than 20 decided matches is marked as few.

A Leader with no saved list shows the deck's curve, counters and odds, and says no tournament list
is saved.

## Adding a new set

The engine pin holds the cards up to OP-17, EB-04 and ST-36. Every card released after it lives in
`src/sets/`:

- `src/sets/cards/<set>/<card>.ts`: one file a card with its printed numbers, colours, types,
  attribute, set code, printings and its effect in TCG Engines' effect format (`CardEffects`),
  never its text;
- `src/sets/cards/index.ts`: the list of those files, written by `npm run draft:cards`;
- `src/sets/reprints.ts`: printings of older cards that came out again in a newer product, with
  that product's set code, so a reprint counts for the set it came out in;
- `test/cards/<set>/<card>.test.ts`: one test a card with an effect, taken from its printed text.

`src/sets/index.ts` registers these with the engine's card registry, so matches, deck checks and
the catalog treat them like the engine's own cards. The catalog fills in their text from the
official card list in `.cache/`. Their pictures are the official site's, but it lets only its
own pages show them, so `npm run fetch:official` saves them in `.cache/card-images/` and the app
serves that folder at `/card-images/` (`vite.config.ts`), copied into `dist/` by the build.

When a new English product comes out:

1. **Add the product** to `SETS` in `src/catalog/sets.ts`, with its code, English name, release
   date and page from the official site's product listing, and its series number from the
   official card list's series menu (`?series=` in the address). Add its Block Number, printed
   on its cards, to `SET_BLOCKS` in `src/catalog/regulation.ts`.
2. **Fetch the official list:** `npm run fetch:official`. Run it again after step 3 to save the
   new cards' pictures.
3. **Draft the cards:** `npm run draft:cards -- --set OP19` writes a file for each card of the set
   that the engine lacks, using the engine's own parser to read the printed text into effects.
   Without `--set` it drafts every missing card and rewrites `src/sets/reprints.ts`. It never
   overwrites a file that is already there unless given `--force`, which would undo corrections.
   It lists the cards whose text the parser read nothing from.
4. **Check each card by hand.** The parser's drafts often drop a filter, a condition or a clause.
   Compare each effect with the card's printed text and image, clause by clause, and correct it,
   using the engine's own cards in `vendor/tcg-engines/submodules/one-piece/packages/cards/src/cards`
   as patterns for the same wording.
5. **Test each card** in `test/cards/<set>/<card>.test.ts` with the engine's `OnePieceTestEngine`:
   set up a board, play, attack or activate as a player would, and assert what the printed text
   promises, including the limits it sets. Break each test once against a wrong effect to see it
   fail. `test/cards/st38/st38-001.test.ts` is a worked example. Write behaviour in your own words:
   the card content check refuses copied text.
6. **Run the checks:** `npm run typecheck`, `npm test`, `npm run list:effect-gaps`, and
   `npm run test:cards -- --cards <the new ids>` to play each new card once.
7. **Update the counts** the tests pin for the new set (`test/sets.test.ts`) and the card total
   the app shows (`e2e/shell.spec.ts`).

When the engine pin moves to a commit that holds some of these cards, delete their files from
`src/sets/cards/` (and their reprint lines), run `npm run draft:cards` to rewrite the index, and
keep their tests: they then check the engine's own version of the card.

## Computer opponents

`src/bots/` holds the computer opponents. The page asks a bot for a move with `createBot(level,
{ seed })` from `src/bots/client.ts`, then `bot.choose(match, seat)`, which returns a command the
page applies with `applyMove`. The board's game already runs in a worker, so for easy, medium
and hard it calls the same `decide` there directly (`src/game/computer.ts`), with the same request
and the same check. For pro it sends that request over its ports to the bot workers the page
started (`src/game/worker.ts`) and checks the merged answer the same way.

Pro can split its search across several workers: `createBot('pro', { seed, workers: 4 })`, or on
the board one worker per processor the device reports, less one, up to 12. Each worker gets the
same request and every n-th of pro's 12 guesses (`splitRequest` in `src/bots/decide.ts`), and the
replies are merged into one choice (`mergeReplies`). The page starts every bot worker itself,
because Safari cannot start a worker from inside a worker
([WebKit bug 322883](https://bugs.webkit.org/show_bug.cgi?id=322883)), and shows an error if one
fails to load or stops. With one worker the search is not split, and on the board the game's
worker searches itself.

The same workers answer a **suggest** request for the board's Suggestions panel
(`src/bots/suggest.ts`, served by `src/bots/serve.ts`): pro's request for the player's own seat,
split by guess the same way, which runs pro's tree search a step at a time and sends what it has
found every 1.5 seconds, kept whole rather than turned into one choice: each move's average value
and in how many guesses it scored best, and the best move in the guesses dealt from each deck
type. A `cancel`, or a request for a move, stops it between steps. The game's worker
(`SuggestAsker` in `src/bots/suggest-asker.ts`) adds up the parts as they come.

### What a bot is shown

The bot runs in a Web Worker (`src/bots/worker.ts`). The page sends it a request built by
`src/bots/host.ts`:

- **the seat view** from `src/engine/seat-view.ts`: the match as that seat sees it. Every card the
  seat could not see, such as the other hand, both decks and face-down Life, keeps its place and
  count but has its card number replaced by `hidden`. The seed, the other player's deck list, the
  engine's logs and its cached data that name hidden cards are taken out;
- **the legal moves** for that seat;
- a seed, a level and a time budget.

The worker never receives the full match, so a bot cannot read the other hand. The page checks
the answer is one of the legal moves before applying it.

Between its moves in one turn a bot keeps two things, both from its own earlier views and
answers: the effects it skipped (below) and, for hard and pro, the plan for the rest of its
turn.

For the whole match the page also remembers what the seat saw of the other player's cards:
every card of theirs it could see when asked to move (their Characters, Stage and trash, so
every counter they spent and Event they used), and every card the game log shows they revealed,
such as a card a search added to their hand. When such a card goes back to a hand, a deck or
face-down Life, pro is still told what it is, as a player at the table would remember it. Only
cards both players saw are kept.

The engine's own `playerView` leaves out data the engine needs to play a move, so bots get the
masked match instead.

A bot also remembers which effects its seat skipped this turn: the engine lets a player activate
an effect, skip it at its prompt, and activate it again, and a bot that skipped once is not
offered it again that turn. The engine also accepts some activations again and again that change
nothing (Bird Neptunian, EB04-016, with nothing to pay); once one leaves the board the seat sees
as it was, the bot is not offered it again that turn. The lines hard, pro (its tree included) and
pro-sampling play out in their search leave out both kinds too, for each player, once the line
itself has skipped the effect or made such an activation, so a turn holding such a card still ends.

### The levels

| Level | How it chooses |
| --- | --- |
| Easy | TCG Engines' aggressive style, with one move in four picked at random. |
| Medium | TCG Engines' balanced style. |
| Hard | Guesses the other player's hidden cards 4 ways, tries up to 8 moves with 6 ways to play out the rest of its turn, and scores the board at the end of the turn. |
| Pro | Guesses 12 ways from the tournament lists for the other player's Leader and grows a tree over the rest of its turn, playing each line on through the other player's next turn in both of the engine's styles before scoring. It also searches its counters, blocks and [Trigger]s in the other player's turn and whether to redraw its opening hand, and can split its guesses across one worker per spare processor. |

The Arena also seats **Pro (sampling)** (`level/pro-sampling`), Pro as it was before its tree:
it tries up to 16 moves, plays each on in the 12 guesses with 6 ways to play out its turn and the
balanced style's reply, and answers in the other player's turn as the balanced style does. It is
kept to measure Pro against; the board does not offer it.

How hard and pro guess and choose:

- **Their own cards:** a bot knows its own deck list, so its own hidden cards are exactly that
  list less every card it has seen.
- **The other player's cards:** hard's guesses deal the other player's hidden cards from cards
  their Leader can use, with extra copies of cards already seen, at most 4 of any card. Pro's
  guesses each pick one of the field's lists for their Leader (see [The field](#the-field)),
  weighted by how well it explains every card of theirs pro has seen, revealed cards included,
  and deal from that list less those cards; for a Leader the field has no list for, pro guesses
  as hard does. When the other deck list is open, as at a tournament with open lists,
  `createBot(level, { seed, openDeckLists: true })` deals from that list less what has been
  seen. The board does not offer open lists: what pro knows of your deck is what anyone could
  read of the tournament field.
- **Hard's choice:** hard plays each move it tries, then plays on in every guess to the end of
  its turn, and takes the move with the best average score. A move that wins in every guess is
  taken over any other, and hard stops searching there. Cut short before it has played every
  move in its first guess, it plays the first move it tried.
- **Pro's tree** (`src/bots/tree.ts`): each position in it is one Pro can see, keyed by what it
  can see of the board, so one tree serves every guess. Each pass picks a move at the root, deals
  the guess that move was tried in least, and walks the tree choosing among the moves legal in
  that guess by how well they have done and how little they have been tried (UCB). It adds one
  new move to the tree, plays on with the balanced style to the end of the turn, and then plays
  the other player's reply twice, once in each engine style, keeping the worse result: a line
  that loses to either reply in a guess counts as a loss there. Giving DON!! is one move per card,
  so a position offers DON!! to more of its cards only as it is visited more, the Leader first.
  Before the first pass, every move at the root is played to the end of the turn in one guess,
  so when its time runs out early Pro still compares them all. Once passes through a move have
  won in each guess, Pro plays that move's most walked line again in all 12 guesses, following
  it while the board looks as the line foresaw and the balanced style after; if it wins in every
  one, Pro takes that move over any other and stops searching. Otherwise it takes the move its
  passes took most often.
- **Pro's defence and redraw:** asked for a counter, a block or a [Trigger] in the other
  player's turn, Pro grows the same tree over its answers and plays that turn out in each guess.
  At the redraw it plays keeping and redrawing on in each guess until both players have had two
  turns. Both get a quarter of its budget: their lines are short, and an attack that would hit
  asks for a counter every time.
- **Split across workers:** each worker grows its own tree over its share of the guesses, and
  the page adds up what each found for each move at the root. A worker checks a move's line in
  all 12 guesses, not only its own, so a move one worker found sure is taken, and that worker
  stops there.
- **Plan:** the engine takes 25 to 100 milliseconds to play one simulated move, so a bot searches
  once and keeps the rest of the chosen line as its plan; pro's is the tree's most walked line,
  then the moves the last pass to leave the tree there played. It plays the plan while the board,
  as far as it can see it, is the one the line foresaw, and searches again when it is not, such
  as after a counter it did not expect.
- **Time:** each search stops at its budget (`DEFAULT_BUDGETS` in `src/bots/protocol.ts`: 400
  simulated moves or 10 seconds for hard, 3,600 or 30 seconds for pro), keeping the best move
  from the guesses it finished. Pro's moves are shared out across its workers, so on a desktop
  with 12 workers each plays 300 of them on its own guess.

### Pro's score

Every searching level scores a position where a line stops with the same kind of sum
(`src/bots/evaluate.ts`): what each side's Life is worth, the last cards the most, its cards in
hand, its Characters by number, cost and power, less a little for each one left rested, with the
other player's Life weighed a little above one's own. Easy, Medium, Hard and Pro (sampling) read
`HARD_WEIGHTS`, the score as it was first written, so Hard stays a fixed yardstick. Pro reads
`PRO_WEIGHTS`, which also count the counter power on the Characters in hand, active [Blocker]s and
active DON!!, and were fitted by `npm run tune:score`:

- it plays 1,000 Medium games, on the gauntlet's decks and on random decks in turn, and keeps each
  position where a turn begins with whether the seat to move went on to win;
- it fits the weights so a score predicts that result in the units Pro's search reads it (a win
  chance of 0.5 + 0.5 tanh(score / 10,000)), by gradient descent from `HARD_WEIGHTS` with a small
  pull back toward them, the way chess engines tune their scores from game positions. Pro's search
  scores a line once the balanced style has played it on to Pro's next turn, so these are the
  positions it scores and the play that follows them.

On the positions of the fifth of the games held out of the fit, Pro's weights predict the result
with a log loss of 0.516, against 0.610 for Hard's. Next to Hard's, they make a card in hand worth
less (616 against 900) but add 472 for each 1,000 of counter power in it, add 466 for each active
DON!!, and weigh a rested Character's risk a little more; they give [Blocker]s no worth. Whether
the new weights win more games has not been measured: `npm run tune:score -- --gate` plays 400
games of Pro with them against Pro with Hard's score at Hard's budget and passes at 55%, but one
such game takes over an hour of one processor, so the gate was not run.

### The field

`src/field/` holds a snapshot of the deck lists players published at recent One Piece
tournaments, read from [Limitless](https://play.limitlesstcg.com)'s public API by `npm run
fetch:field`. Each list keeps only its Leader, its card numbers and counts, its event's name,
date and size, and its placing: no card names, text or pictures, and no player names. Each list
is its own file, as a deck is, so no file names 100 cards; `src/field/meta.json` counts the
players of the 40 most played Leaders, lists published or not. The app never calls Limitless
itself; refresh the snapshot with the command and commit it.

The snapshot of December 2026 covers 120 days: 136 events of 8 or more players in Standard,
473 lists for 58 Leaders (40 of the 136 events published their lists). 91 more lists
were left out because the deck builder refuses them: a card the catalog lacks, a banned card or
a set Standard no longer allows.

Every list is an arena deck (`--decks field`, keyed `field/<Leader>/<n>`). The **gauntlet**
(`--decks gauntlet`) is one list for each of the 8 most played Leaders with a saved list: its
best placing by share of its event, so 2nd of 100 ranks above 1st of 8.

**Match results.** `src/field/matchups.json` counts how each Leader did against each other
Leader at the snapshot's events, from the pairings Limitless publishes. Pairings name players,
not decks, so each match is joined to its two Leaders through that event's standings (the
published list's Leader, else the deck Limitless filed the player under); the player names
and ids are read only to make that join and are never written or printed. Each pair of Leaders
appears once, its Leaders in sorted order, with the first Leader's wins and losses and the
pair's ties and double losses. Mirror matches are counted apart by Leader, byes are not
matches, and a match whose player or result is missing is counted as unknown, not guessed.
`npm run fetch:field -- --results-only` refreshes only this file, for the events of the saved
snapshot's own window (meta.json's `fetched`, back its `days`, the same 8-player and Standard
filters), and leaves the lists, `meta.json` and so the gauntlet as they are; a full refresh
writes both. For the snapshot of December 2026 it read 137 events, one more than the snapshot
counted, since the snapshot keeps the day it was read but not the hour: 8,812 matches, 999
Leader pairs among 85 Leaders, 784 mirror matches, no ties and 10 double losses. 1,597 more
matches were left out for a Leader or result missing; some events record no player's deck.

**Deck types.** `src/field/deck-types.ts` groups one Leader's lists into deck types: k-medoids
on the copies that differ between two lists, starting from the Leader's best-placed list as
the gauntlet picks it, into up to 3 types of at least 5 lists each (fewer types when a type
would be smaller, so a Leader with under 10 lists has one). Each type is named by the one or
two cards whose average copies in its lists most exceed those in the Leader's other lists.
Rocks.D.Xebec (OP17-039) splits its 66 lists into 48 (Streusen and Kaido), 12 (Wang Zhi and Don
Marlon) and 6 (Wang Zhi and Buckin). `typeShares()` gives each type's share of an opponent from the copies of their
cards seen so far, weighing every list as pro does (`explains()` in `src/bots/field.ts`): the
Rocks shares go from 73/18/9 to 99/1/0 once Kaido, Don Marlon and Streusen are seen, and to
1/26/74 after two Wang Zhi and EB02-030. When no list holds every copy seen it also says the
deck fits no saved list well.

How much the field helps, measured by `npm run gate:field`: every fifth event with lists is held
out, and 100 seeded medium games between held-out lists count, at each card played from a hand,
how many of pro's 12 guesses at that hand held a copy of it.

| Guess | Guesses holding the card played next | Rate (95% interval) |
| --- | --- | --- |
| Leader colours (hard's, and pro's before the field) | 1,115 of 15,216 | 7.3% (6.9% to 7.8%) |
| Tournament field (pro's) | 6,134 of 15,216 | 40.3% (39.5% to 41.1%) |

From 1,268 cards played in 95 games of the 100. Games 16, 29, 61, 62 and 96 did not finish in 20
minutes, as game 96 had not in an earlier run, and count no plays; one more stopped early at a
position where the engine offered no move.

### The deck roulette

The arena page's **Decks** mode tests decks rather than bots. One built-in level pilots both
seats, Medium by default or Hard; Pro is not offered, since one of its games took 0.7 to 4.5
hours in its search's gate. You pick the decks: the gauntlet (picked to begin with), the
ready-made and mods' decks, your saved decks with a Leader and 50 cards, and by Leader each of
its deck types (played as the list closest to the rest of its type) and each of its tournament
lists. `src/arena/roulette.ts` draws each game pair's two decks from the run's seed: every pair
of the picked decks once per cycle, in a seeded order of rounds of pairs that share no deck, so
after each round no deck has played two pairs more than another. Within a pair the decks swap seats and
each goes first once. The page shares the games out across one worker per processor less one
for the page, and Stop ends the run after the games being played.

The results are a grid of each deck's record against each other with its win rate and 95%
Wilson interval, and a ranking by overall win rate. Where `src/field/matchups.json` holds the
two decks' Leaders, each cell also gives those Leaders' real record at recent tournaments,
labelled Real, with any lists of theirs. Bot results show how decks do with a bot piloting
them; a deck a person plays well can do better or worse.

### Choices no level makes

`src/bots/sense.ts` takes five moves off every level's list before it chooses, using only powers
its seat can see. A rule that would leave no move leaves the list as it was.

- No attack into a card with more power. A bot can give DON!! first and attack after.
- No counter for an attack that already fails.
- Every [Trigger] is activated.
- No turn end while a card can be played.
- A [Blocker] blocks an attack that would hit, when one can.

Easy stays the weakest by its style and its random moves, not by these mistakes.
`npm run audit:bots -- --levels board,easy,medium,hard,pro --games 40 --out audit.json` counts
them in the board's own setup: ready decks, the player seat played at random. `board` is the
board's first computer, which picked at random. `--games-for pro=8` plays fewer games of a level.

Counts over seeds `rules-0` to `rules-39` (hard 20 games, pro 8), before these rules and after:

| Computer | Attacks into a stronger card | Counters on failing attacks | [Trigger]s skipped | Turn ends with a playable card | Blocks declined on hitting attacks |
| --- | --- | --- | --- | --- | --- |
| Board's first computer | 189 of 604 | 86 of 265 | 23 of 44 | 35 of 281 | 61 of 115 chances |
| Easy | 39 of 430 → 0 of 440 | 17 of 129 → 0 of 102 | 2 of 21 → 0 of 23 | 8 of 197 → 0 of 208 | 45 of 98 → 0 of 74 |
| Medium | 0 of 395 → 0 of 385 | 0 of 55 → 0 of 52 | 0 of 23 → 0 of 17 | 0 of 176 → 0 of 180 | 64 of 115 → 0 of 88 |
| Hard | 6 of 223 → 0 of 222 | 0 of 26 → 0 of 27 | 0 of 17 → 0 of 12 | 0 of 89 → 0 of 89 | 28 of 47 → 0 of 33 |
| Pro | 1 of 97 → 0 of 88 | 0 of 9 → 0 of 9 | 0 of 1 → 0 of 1 | 0 of 39 → 0 of 39 | 10 of 17 → 0 of 14 |

The board now plays the bots, so its Easy is the Easy row. A block is still declined when the
attack would not hit.

These counts were taken before the sixth-Character, redraw and counter rule fixes. Easy and
medium audited again after them still made none of the five choices in 40 games each.

### No bot is provably optimal

While cards are hidden, the best move depends on cards no bot can see. A bot can only weigh
guesses at them, and the number of possible hands and decks is far too large to weigh all of
them. Pro searches the most, but it is not optimal: it tries a few moves and lines of play, not
every one, and scores where they end with a score fitted to game results, not by playing every
game to its end. The engine is the limit: at 25 to 100 milliseconds a simulated move, pro's 30 seconds cover
a few hundred moves in each worker on a desktop and fewer on a phone. A move that wins in every
guess is still not certain to win in every hand the other player could hold.

### Strength

Measured with `npm run test:bots` at the default budgets, every Leader taking part, seats
swapped every other game. The pro rows were measured before pro's anytime search and its tree, with its
earlier budget of 1,500 simulated moves in one worker. A win rate comes with its 95% Wilson interval.

| Pairing | Games | Won by the first | Win rate (95% interval) |
| --- | --- | --- | --- |
| Hard v medium | 67 | 38 | 56.7% (44.8% to 67.9%) |
| Pro v hard | 12 | 7 | 58.3% (32.0% to 80.7%) |
| Pro v medium | 21 | 11 | 52.4% (32.4% to 71.7%), measured before the rules in [Choices no level makes](#choices-no-level-makes) |

The plan asked for 200 hard v medium games; the run was stopped at 67 to share the computer.
Hard is ahead, but the interval still reaches below half. Pro's samples are small because a pro
game takes 20 minutes or more on a desktop; Pro is not shown to be stronger than hard.

Against the board's player seat played at random (the audit above), easy won 38 of 40, medium
39 of 40, hard 20 of 20 and pro 7 of 8.

Legality: 500 games across every pair of levels (`--mix --steps 30`) finished with 0 illegal
moves. Two more games of that run never finished because the engine did not return from a play of
Thatch (OP16-005) beside Sanji; they were replaced, and the engine patch for that hang came after.
