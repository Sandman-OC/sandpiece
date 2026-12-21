// EB05-047, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-047",
  name: "Ripley",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 4000,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Giant",
    "Elbaph"
  ],
  printings: [
    {
      id: "EB05-047",
      rarity: "R"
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
            action: "play",
            source: {
              player: "self",
              zone: "trash"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 2
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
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
            value: 12,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
