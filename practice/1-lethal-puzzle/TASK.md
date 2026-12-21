# Rung 1: a lethal puzzle

Make the mod folder the whole ladder uses, and put a lethal puzzle in it.

1. Make `mods/practice/mod.json`:

   ```json
   { "id": "practice", "name": "Practice", "version": "1.0.0", "api": 1 }
   ```

2. Make `mods/practice/puzzles/my-lethal.ts` with a puzzle whose `id` is
   `my-lethal`. Start from one of `mods/starter/puzzles/` and change it.
3. Run `npm run check:mods` until it lists no problem in your folder.
4. Run `npm run practice -- 1`.

## The check

- The solver proves the puzzle can be won this turn against the opponent's
  best answers.
- The opponent has at least one answer to make on the way: a blocker, a
  counter or a [Trigger]. A puzzle with nothing to play around teaches
  nothing.

## Hints

- Start small: one Leader, one or two Characters, the opponent at 1 Life with
  one counter card in hand. Count power: an attack hits when its power is at
  least the target's.
- `npm run solve:puzzles -- --puzzles practice/my-lethal` prints a winning
  line, or says there is none.
- Open the site's **Puzzles** view (`npm run dev`) and play your puzzle.
