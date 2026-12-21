// EB05-045, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-045",
  name: "Ms. Monday",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "EB05-045",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "ko",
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
                  value: "Baroque Works",
                  match: "includes"
                }
              ]
            }
          }
        ]
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "search",
            lookCount: 3,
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
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "trash"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
