# Rung 4: a bot that scores positions

Make `mods/practice/bots/scorer.ts`, a bot with the `id` `scorer` that tries
its moves and keeps the one that leads to the best position.

`context.guess()` deals a whole match from what your seat can see, with the
hidden cards guessed. `sim.play(match, move.command)` plays a move in it and
`sim.score(match, seat)` scores the result for your seat: Life, hand and
board, in power.

## The check

- In 10 seeded games against `starter/attack-first`, a bot that only
  attacks, your bot wins at least 6.
- It never answers with a move it may not make.

## Hints

- Score each move's position and keep the best. A finished game is worth more
  than any score when your seat won (`sim.finished`, `sim.winner`).
- Ending the turn scores no worse than doing nothing, so a scorer that tries
  it with the rest may end its turn before it attacks. Leave `endTurn` for
  when nothing else is left.
- Compare it with your rung 3 bot in the arena before running the check.
