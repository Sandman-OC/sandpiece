// OP18-048, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-048",
  name: "Mr.1 & Miss Doublefinger",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 6,
  power: 6000,
  attribute: "slash",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-048",
      rarity: "SR"
    },
    {
      id: "OP18-048_p1",
      rarity: "SR"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ],
    effects: [
      {
        trigger: "onPlay",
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
                filter: "cost",
                comparison: "lte",
                value: 5
              },
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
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
