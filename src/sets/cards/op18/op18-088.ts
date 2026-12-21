// OP18-088, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-088",
  name: "Saint Sommers",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 6,
  power: 6000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-088",
      rarity: "R"
    },
    {
      id: "OP18-088_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "turn",
            value: "your"
          },
          {
            condition: "donFieldCount",
            player: "self",
            comparison: "gte",
            value: 6
          }
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "baseCost",
                  comparison: "lte",
                  value: 4
                }
              ]
            }
          }
        ]
      },
      {
        trigger: "onKo",
        costs: [
          {
            cost: "trashFromHand",
            amount: 2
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
              amount: 1
            },
            self: true
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
