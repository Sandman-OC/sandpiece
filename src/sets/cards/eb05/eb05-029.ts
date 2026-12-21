// EB05-029, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-029",
  name: "Kimono Sleeve Cage",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 5,
  traits: [
    "Navy"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-029",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        // The printed effect also negates the chosen Character before it is
        // returned. returnToHand cannot reuse an earlier action's target, so
        // the negation that would get past the target's own protection is
        // left out rather than letting two different Characters be chosen.
        trigger: "main",
        costs: [
          { cost: "trashFromHand", amount: 1 }
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "opponent",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [
                { filter: "cost", comparison: "lte", value: 6 }
              ]
            }
          }
        ],
        optional: true
      },
      {
        trigger: "trigger",
        actions: [
          { action: "draw", player: "self", amount: 2 },
          { action: "trashFromHand", player: "self", amount: 1 }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
