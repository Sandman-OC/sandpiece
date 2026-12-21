// OP18-057, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-057",
  name: "Atomic Dicer",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-057",
      rarity: "UC"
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
            action: "returnToHand",
            target: {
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
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            },
            value: 3000,
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
