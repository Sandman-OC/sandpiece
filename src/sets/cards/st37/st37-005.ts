// ST37-005, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-005",
  name: "Nami",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 1000,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-005",
      rarity: "C"
    },
    {
      id: "ST37-005_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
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
