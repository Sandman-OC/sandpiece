// OP18-020, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-020",
  name: "Stop Fighting!!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-020",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "counter",
        // The engine has no cost that takes every Life card, so the payment is
        // an optional move of all Life cards to hand, and the rest resolves only
        // when at least one card moved, as a cost that could not be paid would.
        optional: true,
        actions: [
          {
            action: "removeFromLife",
            player: "self",
            count: { untilRemaining: 0 },
            destination: "hand",
            thenActions: [
              {
                action: "modifyPower",
                target: { player: "opponent", zones: ["leader", "character"], count: { amount: "all" } },
                value: -5000,
                duration: "thisTurn",
                condition: { condition: "leaderName", name: "Nefeltari Vivi" }
              }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
