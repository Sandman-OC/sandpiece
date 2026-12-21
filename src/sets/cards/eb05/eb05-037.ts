// EB05-037, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-037",
  name: "Black Maria",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Animal Kingdom Pirates"
  ],
  printings: [
    {
      id: "EB05-037",
      rarity: "R"
    },
    {
      id: "EB05-037_p1",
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
                value: "Animal Kingdom Pirates",
                match: "exact"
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
