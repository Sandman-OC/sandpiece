// OP18-092, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-092",
  name: "Roronoa Zoro",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 2,
  power: 2000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Elbaph",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-092",
      rarity: "UC"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "existsOnField",
            zone: "character",
            filters: [
              {
                filter: "cost",
                comparison: "gte",
                value: 12
              }
            ]
          }
        ],
        actions: [
          {
            action: "modifyPower",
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
            value: 3000,
            duration: "permanent"
          }
        ]
      },
      {
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "trash",
            comparison: "gte",
            value: 10
          }
        ],
        actions: [
          {
            action: "grantKeyword",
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
            keyword: "rush",
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
