// EB05-046, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-046",
  name: "Yamato",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Land of Wano"
  ],
  printings: [
    {
      id: "EB05-046",
      rarity: "SR"
    },
    {
      id: "EB05-046_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "setBasePower",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            },
            value: 7000,
            duration: "thisTurn",
            // The engine checks a condition on any action before resolving it, but
            // the SetBasePowerAction type at the pinned commit does not list one.
            // @ts-expect-error
            condition: {
              condition: "zoneCount",
              player: "self",
              zone: "trash",
              comparison: "gte",
              value: 10
            }
          }
        ],
        optional: true
      }
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "hasCard",
            player: "opponent",
            zone: "character",
            filters: [
              {
                filter: "basePower",
                comparison: "gte",
                value: 8000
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
          },
          {
            action: "modifyPower",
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
            value: 3000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
