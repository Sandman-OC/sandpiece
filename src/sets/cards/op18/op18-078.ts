// OP18-078, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-078",
  name: "Mini-Merry",
  cardType: "stage",
  color: [
    "purple"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 5,
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-078",
      rarity: "UC"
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
            cost: "restThisCard"
          }
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 4,
                upTo: true
              }
            },
            count: {
              amount: 1
            },
            donState: "rested",
            distribution: "each"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
