// ST37-014, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-014",
  name: "Eyelashes",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 1000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "ST37-014",
      rarity: "C"
    },
    {
      id: "ST37-014_p1",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "gte",
                value: 1
              },
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "eq",
                value: 0,
                filters: [
                  {
                    filter: "trait",
                    value: "Alabasta",
                    match: "exact",
                    negate: true
                  }
                ]
              }
            ]
          }
        ],
        actions: [
          {
            action: "grantKeyword",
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
            keyword: "blocker",
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
