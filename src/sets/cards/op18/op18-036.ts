// OP18-036, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-036",
  name: "Monkey.D.Luffy",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 2,
  power: 0,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-036",
      rarity: "UC"
    }
  ],
  effects: {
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
            action: "draw",
            player: "self",
            amount: 1
          },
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
