// EB05-039, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-039",
  name: "Pink Hornet",
  cardType: "event",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: [
    "The Vinsmoke Family",
    "GERMA 66"
  ],
  printings: [
    {
      id: "EB05-039",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "returnDon",
            amount: 1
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
              condition: "leaderTrait",
              trait: "The Vinsmoke Family",
              match: "exact"
            }
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        costs: [
          {
            cost: "returnDon",
            amount: 1
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            },
            value: 4000,
            duration: "thisBattle"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
