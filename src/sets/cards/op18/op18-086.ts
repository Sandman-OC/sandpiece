// OP18-086, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-086",
  name: "Goldberg",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Giant",
    "Elbaph",
    "New Giant Pirates"
  ],
  printings: [
    {
      id: "OP18-086",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "ko",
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
                  value: 4
                }
              ]
            }
          }
        ]
      }
    ],
    permanentEffects: [
      {
        actions: [
          {
            action: "modifyCost",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            },
            value: 12
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
