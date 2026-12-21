// OP18-095, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-095",
  name: "I'm Late, I'm Very Late!!",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-095",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Celestial Dragons",
            match: "exact"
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
              amount: 1,
              upTo: true
            },
            revealFilters: [
              {
                filter: "anyOf",
                filters: [
                  {
                    filter: "name",
                    value: "Sleeptids"
                  },
                  {
                    filter: "trait",
                    value: "Holy Knights of God",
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
            action: "activateEffect",
            effectTrigger: "main"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
