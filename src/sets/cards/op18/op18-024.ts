// OP18-024, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-024",
  name: "Kokoro",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 2,
  power: 0,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Water Seven"
  ],
  printings: [
    {
      id: "OP18-024",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "endOfYourTurn",
        costs: [
          {
            cost: "trashThisCard"
          }
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
