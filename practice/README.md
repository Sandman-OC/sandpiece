# The practice ladder

Six rungs that teach Sandpiece's mods by making them: two lethal puzzles,
then four bots, each a step harder than the last. Every rung's work goes in
one mod folder of your own, `mods/practice/`, and every rung has a check:

```
npm run practice          checks every rung, in order
npm run practice -- 3     checks rung 3 only
```

A rung's check prints `PASS` or `NOT YET` with what it found, and the
command fails until every rung it checks passes. Read
[`docs/MODDING.md`](../docs/MODDING.md) first; it describes every field and
function the rungs use.

| Rung | You make | Its check |
| --- | --- | --- |
| [1. A lethal puzzle](1-lethal-puzzle/TASK.md) | `mods/practice/puzzles/`, id `my-lethal` | The solver proves it wins this turn, and the opponent has an answer to make on the way. |
| [2. A puzzle with one answer](2-one-answer-puzzle/TASK.md) | id `one-answer` | Exactly one winning line. |
| [3. A bot that attacks](3-attack-bot/TASK.md) | `mods/practice/bots/`, id `attacker` | Never ends its turn while it could attack; beats `starter/random` in 8 of 10 games. |
| [4. A bot that scores positions](4-scoring-bot/TASK.md) | id `scorer` | Beats `starter/attack-first` in 6 of 10 games. |
| [5. A bot that finds lethal](5-lethal-bot/TASK.md) | id `finisher` | Wins 6 of the 10 starter puzzles against the solver's defence. |
| [6. A search bot that plays fair](6-fair-search-bot/TASK.md) | id `searcher` | Gives the same answer to the same view, weighs two or more guesses of the hidden cards, and beats the medium level in 3 of 8 games. |

The bot rungs play seeded games, so a check gives the same result each time
for the same bot. The games use TCG Engines' six ready-made decks, with the
bots swapping seats and decks in each pair of games.

The checks take from a second (the puzzles) to a few minutes (rung 6, whose
bot searches); `npm run practice -- --workers 2` plays fewer games at once on
a computer with few cores.
