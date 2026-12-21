// OP18-029, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-029",
  name: "Tony Tony.Chopper",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 9,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-029",
      rarity: "R"
    },
    {
      id: "OP18-029_p1",
      rarity: "R"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ],
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            },
            count: {
              amount: 3,
              upTo: true
            },
            donState: "rested"
          },
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            }
          },
          {
            action: "freeze",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            }
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
