// OP18-110, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-110",
  name: "Blueno",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-110",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 4,
            source: {
              player: "self",
              zone: "deck"
            },
            revealCount: {
              amount: 1,
              upTo: true
            },
            revealFilters: [
              {
                filter: "excludeName",
                value: "Blueno"
              },
              {
                filter: "trait",
                value: "CP",
                match: "includes"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "bottom"
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "ko",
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
                  filter: "cost",
                  comparison: "lte",
                  value: 2
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
