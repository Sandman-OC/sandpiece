// EB05-005, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-005",
  name: "Belo Betty",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Revolutionary Army"
  ],
  printings: [
    {
      id: "EB05-005",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: 3, upTo: true },
              filters: [
                { filter: "trait", value: "Revolutionary Army", match: "exact" },
                { filter: "hasTrigger", value: true }
              ]
            },
            value: 2000,
            duration: "thisTurn"
          }
        ]
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard"
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: -2000,
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
