// ST38-016, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-016",
  name: "Do You Realize Who I Am?!",
  cardType: "event",
  color: [
    "black"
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
      id: "ST38-016",
      rarity: "C"
    },
    {
      id: "ST38-016_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          { cost: "restDon", amount: 1 }
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: ["trash"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "trait", value: "Baroque Works", match: "includes" }]
            }
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "trash",
            comparison: "gte",
            value: 10
          }
        ],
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
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
