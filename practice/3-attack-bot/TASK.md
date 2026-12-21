# Rung 3: a bot that attacks

Make `mods/practice/bots/attacker.ts`, a bot with the `id` `attacker` that
plays its cards and attacks.

Start from `mods/starter/bots/random.ts`. Each move in `context.moves` has a
`command.type`: `playCard`, `attachDon`, `declareAttack`, `activateEffect`,
`resolvePrompt` (an answer to a prompt, such as a counter) or `endTurn`. Pick
by type instead of at random.

## The check

- In 10 seeded games against `starter/random`, your bot never ends its turn
  while it still has an attack it could make.
- It wins at least 8 of the 10.
- It never answers with a move it may not make.

## Hints

- A good order: play a card, give DON!! to the Leader, attack the Leader, and
  end the turn only when nothing else is left.
- An attack's `label` ends with "at the Leader" when it targets the Leader.
- Try it in the arena: `npm run arena -- --a practice/attacker --b starter/random`.
