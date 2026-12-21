// ST38-007, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-007",
  name: "Miss.MerryChristmas(Drophy)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 3,
  power: 2000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-007",
      rarity: "C"
    },
    {
      id: "ST38-007_p1",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "handCount",
            player: "self",
            comparison: "lte",
            value: 4
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
