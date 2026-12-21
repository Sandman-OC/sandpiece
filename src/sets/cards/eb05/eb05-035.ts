// EB05-035, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-035",
  name: "Speed",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 6,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "SMILE",
    "Animal Kingdom Pirates"
  ],
  printings: [
    {
      id: "EB05-035",
      rarity: "C"
    }
  ],
  effects: {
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
            action: "search",
            lookCount: 5,
            source: {
              player: "self",
              zone: "deck"
            },
            revealCount: {
              amount: 2,
              upTo: true
            },
            revealFilters: [
              {
                filter: "trait",
                value: "SMILE",
                match: "exact"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "bottom"
          },
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 2,
              upTo: true
            },
            filters: [
              {
                filter: "power",
                comparison: "lte",
                value: 5000
              },
              {
                filter: "trait",
                value: "SMILE",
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
