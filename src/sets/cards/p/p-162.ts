// P-162, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "P-162",
  name: "Mr.Prince",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "P",
  setId: "P",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  alternateNames: [
    "Sanji"
  ],
  printings: [
    {
      id: "P-162",
      rarity: "P"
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
              amount: 1,
              upTo: true
            },
            revealFilters: [
              {
                filter: "trait",
                value: "Alabasta",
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
