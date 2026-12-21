// EB05-053, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-053",
  name: "Charlotte Praline",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island",
    "The Sun Pirates"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-053",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "handCount",
            player: "opponent",
            comparison: "gte",
            value: 9
          }
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: [
                "hand"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            position: "top"
          }
        ],
        oncePerTurn: true
      },
      {
        trigger: "trigger",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "playThisCard",
            condition: {
              condition: "lifeCount",
              player: "self",
              comparison: "lte",
              value: 2
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
