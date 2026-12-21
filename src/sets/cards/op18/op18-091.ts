// OP18-091, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-091",
  name: "Brogy",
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
      id: "OP18-091",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: [
                "trash"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cardCategory",
                  value: "character"
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 2
                }
              ]
            }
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
