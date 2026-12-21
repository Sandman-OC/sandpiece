// OP18-070, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-070",
  name: "Tom",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Fish-Man",
    "Water Seven"
  ],
  printings: [
    {
      id: "OP18-070",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 1
          },
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: [
                "trash"
              ],
              count: {
                amount: 2,
                upTo: true
              },
              filters: [
                {
                  filter: "cardCategory",
                  value: "stage"
                }
              ]
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
