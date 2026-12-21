// OP18-015, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-015",
  name: "Eyelashes",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-015",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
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
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: -3000,
            duration: "thisTurn",
            condition: {
              condition: "leaderTrait",
              trait: "Alabasta",
              match: "exact"
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
