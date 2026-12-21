// EB05-043, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-043",
  name: "Perona",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Thriller Bark Pirates"
  ],
  printings: [
    {
      id: "EB05-043",
      rarity: "R"
    },
    {
      id: "EB05-043_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "choice",
            options: [
              [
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
                        value: 6
                      }
                    ]
                  }
                }
              ],
              [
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
                        value: 6
                      }
                    ]
                  }
                }
              ]
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
