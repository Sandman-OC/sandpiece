// OP18-065, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-065",
  name: "Saint Gunko",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 10,
  power: 11000,
  attribute: "?",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-065",
      rarity: "SR"
    },
    {
      id: "OP18-065_p1",
      rarity: "SR"
    },
    {
      id: "OP18-065_p2",
      rarity: "SR"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 1
          }
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "trash"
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
                value: "Celestial Dragons",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
