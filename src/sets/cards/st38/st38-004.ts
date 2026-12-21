// ST38-004, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-004",
  name: "Miss.Goldenweek(Marianne)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-004",
      rarity: "C"
    },
    {
      id: "ST38-004_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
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
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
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
