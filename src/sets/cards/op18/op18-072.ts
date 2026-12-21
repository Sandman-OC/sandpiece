// OP18-072, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-072",
  name: "The Franky Family",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Water Seven",
    "The Franky Family"
  ],
  printings: [
    {
      id: "OP18-072",
      rarity: "R"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "activateMain",
        conditions: [
          {
            condition: "hasCard",
            player: "self",
            zone: "stage",
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 5
              }
            ]
          }
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "self",
              zones: [
                "stage"
              ],
              count: {
                amount: 1
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5
                }
              ]
            },
            thenActions: [
              {
                action: "modifyPower",
                target: {
                  player: "opponent",
                  zones: [
                    "character"
                  ],
                  count: {
                    amount: 1,
                    upTo: true
                  }
                },
                value: -3000,
                duration: "thisTurn",
                condition: {
                  condition: "playedThisTurn"
                }
              }
            ]
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
