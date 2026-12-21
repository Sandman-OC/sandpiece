// EB05-009, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-009",
  name: "Fight and Die with Me!!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  traits: [
    "East Blue",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "EB05-009",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: "all"
              },
              filters: [
                {
                  filter: "basePower",
                  comparison: "lte",
                  value: 4000
                }
              ]
            },
            value: 1000,
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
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
