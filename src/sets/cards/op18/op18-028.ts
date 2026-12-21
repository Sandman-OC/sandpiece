// OP18-028, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-028",
  name: "Chimney",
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
    "Water Seven"
  ],
  printings: [
    {
      id: "OP18-028",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restCards",
            amount: 1,
            filters: [
              { filter: "cardCategory", value: "character" },
              { filter: "name", value: "Gonbe" }
            ]
          },
          { cost: "restThisCard" }
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["leader"],
              count: { amount: 1 },
              filters: [{ filter: "name", value: "Monkey.D.Luffy" }]
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
