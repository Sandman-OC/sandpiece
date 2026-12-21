// EB05-019, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-019",
  name: "I Choose to Open This Country to the World!! I Want to Fight on Your Side!!!",
  cardType: "event",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: [
    "Land of Wano"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-019",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "counter",
        costs: [
          {
            cost: "restCards",
            amount: 1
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
              },
              filters: [
                {
                  filter: "trait",
                  value: "Land of Wano",
                  match: "exact"
                }
              ]
            },
            value: 4000,
            duration: "thisBattle"
          }
        ],
        optional: true
      },
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "lifeCount",
            player: "opponent",
            comparison: "lte",
            value: 3
          }
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "power",
                comparison: "lte",
                value: 6000
              },
              {
                filter: "trait",
                value: "Land of Wano",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
