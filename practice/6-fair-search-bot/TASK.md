# Rung 6: a search bot that plays fair

Make `mods/practice/bots/searcher.ts`, a bot with the `id` `searcher` that
weighs each move across several guesses of the cards it cannot see.

A bot sees only its own seat, so it can never read your hand. Playing fair
also means deciding only from what it was given: the same view and seed
always get the same answer, with every random number taken from
`context.random()` or `context.guess()`, never `Math.random()`.

## The check

- At 12 of its choices in a game against the easy level, the bot is asked
  twice with the same view and seed and must answer the same way both times.
- Each of those choices calls `guess()` at least twice.
- In 8 seeded games against the built-in medium level it wins at least 3.
- It never answers with a move it may not make.

## Hints

- Deal a few guesses once per choice and try every move in each; average the
  scores.
- After your move, let the opponent answer (`sim.toMove`, `sim.moves`) before
  scoring, so an attack is scored once its counter is known.
- Keep each choice to a few hundred engine steps: the check plays 8 games.
