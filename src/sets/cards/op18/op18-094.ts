// OP18-094, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-094",
  name: "Hee Hee Hee!! I Smell Adventure!!",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  traits: [
    "Elbaph",
    "The Four Emperors",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-094",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "search",
            lookCount: 5,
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
                value: "Elbaph",
                match: "exact"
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
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
