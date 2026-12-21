// OP18-074, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-074",
  name: "Can You Please Sail on the Ship I Made?!",
  cardType: "event",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  traits: [
    "Water Seven",
    "The Franky Family"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-074",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "counter",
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
            duration: "thisBattle",
            condition: {
              condition: "hasCard",
              player: "self",
              zone: "stage",
              filters: [
                {
                  filter: "cost",
                  comparison: "gte",
                  value: 5
                }
              ]
            }
          }
        ]
      },
      {
        trigger: "trigger",
        costs: [
          {
            cost: "returnDon",
            amount: 1
          }
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: [
                "trash"
              ],
              count: {
                amount: 2,
                upTo: true
              },
              filters: [
                {
                  filter: "cardCategory",
                  value: "stage"
                }
              ]
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
