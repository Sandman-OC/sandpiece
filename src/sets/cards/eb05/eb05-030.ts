// EB05-030, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-030",
  name: "Take Care, Everybody. ♡",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 2,
  traits: [
    "East Blue",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "EB05-030",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [
          {
            condition: "leaderName",
            name: "Nami"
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
        ]
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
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
            value: 1000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
