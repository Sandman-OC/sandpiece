// OP18-096, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-096",
  name: "I'll Make the Call",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-096",
      rarity: "R"
    },
    {
      id: "OP18-096_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "restDon",
            amount: 3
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
                value: 6
              },
              {
                filter: "trait",
                value: "Holy Knights of God",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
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
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: 4000,
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
