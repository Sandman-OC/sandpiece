// ST37-017, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-017",
  name: "I'm Gonna Defeat You!!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 6,
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "ST37-017",
      rarity: "C"
    },
    {
      id: "ST37-017_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 10000
                }
              ]
            }
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: -3000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
