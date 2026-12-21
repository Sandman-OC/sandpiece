// OP18-084, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-084",
  name: "Saint Gunko",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 1,
  power: 2000,
  attribute: "special",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-084",
      rarity: "SR"
    },
    {
      id: "OP18-084_p1",
      rarity: "SR"
    },
    {
      id: "OP18-084_p2",
      rarity: "SP"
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
                filter: "trait",
                value: "Holy Knights of God",
                match: "exact"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "trash"
          }
        ]
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 4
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
                filter: "cost",
                comparison: "lte",
                value: 6
              },
              {
                filter: "trait",
                value: "Holy Knights of God",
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
