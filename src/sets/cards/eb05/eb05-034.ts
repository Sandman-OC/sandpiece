// EB05-034, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-034",
  name: "Sugar",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 2,
  power: 0,
  counter: 2000,
  attribute: "special",
  traits: [
    "Donquixote Pirates"
  ],
  printings: [
    {
      id: "EB05-034",
      rarity: "SR"
    },
    {
      id: "EB05-034_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 2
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
            value: -4000,
            duration: "thisTurn",
            condition: {
              condition: "donFieldCount",
              player: "self",
              comparison: "gte",
              value: 7
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
