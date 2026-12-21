// EB05-025, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-025",
  name: "Domino",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Impel Down"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-025",
      rarity: "C"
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
                value: "Impel Down",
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
            action: "activateEffect",
            effectTrigger: "onPlay"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
