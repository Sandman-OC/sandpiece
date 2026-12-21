# Rung 2: a puzzle with one answer

Make `mods/practice/puzzles/one-answer.ts`, a puzzle with the `id`
`one-answer` that has exactly one winning line.

The solver counts lines as sets of moves: playing the same moves in another
order is the same line. So one answer means one set of moves wins, and every
other set loses to the opponent's best answers.

## The check

- The puzzle can be won this turn.
- There is exactly one winning line.
- The opponent has at least one answer to make on the way.

## Hints

- `npm run solve:puzzles -- --puzzles practice/one-answer` counts the lines.
  When there are several, look at what makes the others work and take it
  away: a DON!! too many, a second attacker, a counter too weak.
- A blocker or a counter the opponent may use only once is a good way to
  force one order of attacks.
- `starter/fresh-off-the-bench` has one answer; see why before making yours.
