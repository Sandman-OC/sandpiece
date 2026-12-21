// OP18-027, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-027",
  name: "Zoro & Sogeking",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  power: 6000,
  attribute: [
    "slash",
    "ranged"
  ],
  traits: [
    "Sniper Island",
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-027",
      rarity: "R"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [{ condition: "turn", value: "opponent" }],
        actions: [
          {
            action: "setBasePower",
            target: {
              player: "self",
              zones: ["leader"],
              count: { amount: 1 },
              filters: [
                { filter: "name", value: "Monkey.D.Luffy" },
                { filter: "state", value: "active" },
                { filter: "attachedDon", comparison: "gte", value: 3 }
              ]
            },
            value: 7000
          }
        ]
      }
    ],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "costArea"
              ],
              count: {
                amount: 2,
                upTo: true
              }
            }
          },
          {
            action: "cannotBeRested",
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
            },
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
