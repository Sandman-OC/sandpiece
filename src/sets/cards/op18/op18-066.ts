// OP18-066, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-066",
  name: "Zambai",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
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
      id: "OP18-066",
      rarity: "C"
    }
  ],
  effects: {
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
                duration: "thisTurn"
              }
            ]
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
