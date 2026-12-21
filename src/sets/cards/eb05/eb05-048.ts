// EB05-048, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-048",
  name: "Hedgehog Stinger",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "EB05-048",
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
            amount: 1
          },
          {
            cost: "koCharacter",
            amount: 1,
            filters: [{ filter: "trait", value: "Baroque Works", match: "includes" }]
          }
        ],
        actions: [
          {
            action: "cannotActivate",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: "all"
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "eq",
                  value: 0
                }
              ]
            },
            keyword: "blocker",
            duration: "thisTurn"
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
