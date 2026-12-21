// OP18-025, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-025",
  name: "Gonbe",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Animal",
    "Water Seven"
  ],
  printings: [
    {
      id: "OP18-025",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "endOfYourTurn",
        conditions: [
          {
            condition: "cardState",
            target: "this",
            property: "state",
            comparison: "eq",
            value: "rested"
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
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
