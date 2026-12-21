// ST38-011, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-011",
  name: "Mr.3(Galdino)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 3,
  power: 2000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-011",
      rarity: "C"
    },
    {
      id: "ST38-011_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ]
      },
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
                  value: 2
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
