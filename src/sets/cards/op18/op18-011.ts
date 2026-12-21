// OP18-011, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-011",
  name: "Nefeltari Vivi",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 2,
  power: 0,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-011",
      rarity: "SR"
    },
    {
      id: "OP18-011_p1",
      rarity: "SR"
    }
  ],
  effects: {
    permanentEffects: [
      {
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: "all" },
              filters: [
                { filter: "trait", value: "Animal", match: "exact" },
                { filter: "trait", value: "Alabasta", match: "exact" }
              ]
            },
            value: 1000,
            duration: "permanent"
          }
        ]
      },
      {
        conditions: [
          {
            condition: "turn",
            value: "opponent"
          }
        ],
        actions: [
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
            keyword: "blocker",
            duration: "permanent"
          },
          {
            action: "modifyPower",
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
            value: 6000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
