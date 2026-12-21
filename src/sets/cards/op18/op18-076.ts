// OP18-076, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-076",
  name: "Shark Submerge 3",
  cardType: "stage",
  color: [
    "purple"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 5,
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-076",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true
            },
            state: "rested"
          }
        ]
      },
      {
        trigger: "onOpponentAttack",
        costs: [
          {
            cost: "restThisCard"
          }
        ],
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
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 5000
                }
              ]
            },
            value: 1000,
            duration: "thisTurn"
          },
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 2,
                upTo: true
              }
            },
            value: 1000,
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
