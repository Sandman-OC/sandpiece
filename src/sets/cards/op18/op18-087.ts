// OP18-087, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-087",
  name: "Stansen",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Giant",
    "Elbaph",
    "New Giant Pirates"
  ],
  printings: [
    {
      id: "OP18-087",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        actions: [
          {
            action: "modifyCost",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            },
            value: 12
          }
        ]
      },
      {
        conditions: [
          {
            condition: "notHasCard",
            player: "self",
            zone: "character",
            filters: [{ filter: "cost", comparison: "lt", value: 12 }]
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            value: 2000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
