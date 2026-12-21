// EB05-011, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-011",
  name: "Otohime",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-011",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "turnLifeFaceUp",
            count: 1,
            faceUp: false
          }
        ],
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5
                }
              ]
            },
            condition: {
              condition: "leaderName",
              name: "Shirahoshi"
            }
          }
        ],
        optional: true,
        conditions: [
          {
            condition: "leaderName",
            name: "Shirahoshi"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
