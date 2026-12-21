// OP18-075, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-075",
  name: "Thousand Sunny",
  cardType: "stage",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-075",
      rarity: "R"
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
            amount: 1
          },
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true
            },
            state: "rested"
          }
        ]
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnDon",
            amount: 2
          },
          {
            cost: "restThisCard"
          }
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "trait",
                  value: "Straw Hat Crew",
                  match: "exact"
                },
                {
                  filter: "power",
                  comparison: "lte",
                  value: 7000
                }
              ]
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
