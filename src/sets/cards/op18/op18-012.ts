// OP18-012, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-012",
  name: "Pincers",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-012",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [
                { filter: "trait", value: "Animal", match: "exact" },
                { filter: "trait", value: "Alabasta", match: "exact" }
              ]
            },
            value: 1000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
