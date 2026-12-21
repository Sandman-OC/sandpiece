// OP18-089, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-089",
  name: "Dorry",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  power: 5000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Giant",
    "Elbaph",
    "Giant Pirates"
  ],
  printings: [
    {
      id: "OP18-089",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1
          }
        ],
        optional: true
      }
    ],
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
      }
    ]
  }
} satisfies NewCardDefinition;
