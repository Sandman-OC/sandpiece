// ST37-003, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-003",
  name: "Sanji",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 3000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-003",
      rarity: "C"
    },
    {
      id: "ST37-003_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Alabasta",
            match: "exact"
          }
        ],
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 4000
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
