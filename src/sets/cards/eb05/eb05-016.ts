// EB05-016, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-016",
  name: "Nico Robin",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 6,
  power: 6000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-016",
      rarity: "SR"
    },
    {
      id: "EB05-016_p1",
      rarity: "SR"
    },
    {
      id: "EB05-016_p2",
      rarity: "SP"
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
          }
        ],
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
              { filter: "cardCategory", value: "character" },
              { filter: "cost", comparison: "lte", value: 5 },
              { filter: "attribute", value: "wisdom" }
            ]
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "rest",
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
                  filter: "cost",
                  comparison: "lte",
                  value: 6
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
