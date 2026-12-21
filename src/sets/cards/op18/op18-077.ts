// OP18-077, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-077",
  name: "White Hobby Horse 1",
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
      id: "OP18-077",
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
            action: "grantKeyword",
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
                }
              ]
            },
            keyword: "rushCharacter",
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
