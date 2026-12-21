// ST38-015, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-015",
  name: "Don't Be So Full of Yourself. Fish Bait.",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 1,
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-015",
      rarity: "C"
    },
    {
      id: "ST38-015_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [
          { condition: "leaderTrait", trait: "Baroque Works", match: "includes" }
        ],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "returnToHand",
                  target: {
                    player: "any",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 2 }]
                  }
                }
              ],
              [
                {
                  action: "returnToDeck",
                  target: {
                    player: "any",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 2 }]
                  },
                  position: "bottom"
                }
              ]
            ]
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
