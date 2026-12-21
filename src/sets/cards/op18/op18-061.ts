// OP18-061, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-061",
  name: "Iceburg",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 2,
  power: 0,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Water Seven",
    "Galley-La Company"
  ],
  printings: [
    {
      id: "OP18-061",
      rarity: "SR"
    },
    {
      id: "OP18-061_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
                filter: "anyOf",
                filters: [
                  {
                    filter: "cardCategory",
                    value: "stage"
                  },
                  {
                    filter: "trait",
                    value: "Water Seven",
                    match: "exact"
                  }
                ]
              }
            ],
            revealDestination: "hand",
            remainderPosition: "bottom"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
