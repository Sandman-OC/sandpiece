// OP18-052, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-052",
  name: "Mr.5 & Miss.Valentine",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 5,
  power: 4000,
  counter: 2000,
  attribute: [
    "strike",
    "special"
  ],
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-052",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 3
              },
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ]
      }
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1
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
            value: 1000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
