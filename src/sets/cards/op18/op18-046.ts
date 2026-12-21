// OP18-046, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-046",
  name: "Mr.0 & Ms. All Sunday",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 9,
  power: 10000,
  attribute: [
    "special",
    "wisdom"
  ],
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-046",
      rarity: "SR"
    },
    {
      id: "OP18-046_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: "all"
              }
            },
            count: {
              amount: 2,
              upTo: true
            },
            donState: "rested",
            distribution: "each"
          }
        ]
      },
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
              },
              filters: [
                {
                  filter: "trait",
                  value: "Baroque Works",
                  match: "includes"
                }
              ]
            },
            value: 7000,
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
