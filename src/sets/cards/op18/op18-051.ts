// OP18-051, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-051",
  name: "Mr.4 & Miss.MerryChristmas",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: [
    "slash",
    "strike"
  ],
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-051",
      rarity: "R"
    },
    {
      id: "OP18-051_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "restDon",
            amount: 5
          }
        ],
        actions: [
          {
            action: "returnToDeck",
            target: {
              player: "any",
              zones: [
                "character"
              ],
              count: {
                amount: 2,
                upTo: true
              }
            },
            targetGroups: [
              {
                player: "any",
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
              },
              {
                player: "any",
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
                    value: 5
                  }
                ]
              }
            ],
            position: "bottom"
          }
        ],
        optional: true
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
