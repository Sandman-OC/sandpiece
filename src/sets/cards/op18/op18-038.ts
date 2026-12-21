// OP18-038, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-038",
  name: "Shoot Down That Flag.",
  cardType: "event",
  color: [
    "green"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-038",
      rarity: "UC"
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
                filter: "anyOf",
                filters: [
                  {
                    filter: "name",
                    value: "Sogeking"
                  },
                  {
                    filter: "trait",
                    value: "Straw Hat Crew",
                    match: "exact"
                  }
                ]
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
