// EB05-002, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-002",
  name: "Doll",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Navy"
  ],
  printings: [
    {
      id: "EB05-002",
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
                filter: "cost",
                comparison: "gte",
                value: 2
              },
              {
                filter: "trait",
                value: "Navy",
                match: "exact"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "bottom"
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
