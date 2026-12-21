// ST37-002, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-002",
  name: "Usopp",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 1000,
  counter: 1000,
  attribute: "ranged",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-002",
      rarity: "C"
    },
    {
      id: "ST37-002_p1",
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
                  filter: "power",
                  comparison: "lte",
                  value: 2000
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
