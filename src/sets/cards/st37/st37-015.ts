// ST37-015, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-015",
  name: "You're the One Who's a Minnow!!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "ST37-015",
      rarity: "C"
    },
    {
      id: "ST37-015_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "counter",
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
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: 4000,
            duration: "thisBattle"
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "trashFromField",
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
                  value: 5000
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
