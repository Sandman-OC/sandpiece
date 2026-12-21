# Rung 5: a bot that finds lethal

Make `mods/practice/bots/finisher.ts`, a bot with the `id` `finisher` that
looks for a way to win this turn and plays it when there is one.

The check plays your bot through the ten starter puzzles as the attacker,
with the solver answering for the opponent, as the site's puzzle mode does.
Your bot sees only its own seat: the opponent's hand is hidden in the
puzzles that hide it.

## The check

- Your bot wins at least 6 of the 10 starter puzzles.
- It never answers with a move it may not make.

## Hints

- Search a match from `guess()`: on your moves, a move wins if it leads to a
  win; on the opponent's answers (`sim.toMove` names the opponent's seat), a
  position wins only if every answer still leads to a win.
- Stop when the turn ends (`match.state.turnNumber` changes) or the game is
  over.
- Each engine step takes milliseconds: count the positions you weigh and give
  up past a few hundred, then fall back to your rung 3 bot's choice.
