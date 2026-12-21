// OP18-097, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-097",
  name: "Abyss Pentagram",
  cardType: "stage",
  color: [
    "black"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  traits: [
    "Celestial Dragons",
    "Holy Knights of God",
    "Five Elders"
  ],
  printings: [
    {
      id: "OP18-097",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "trashFromDeck",
            player: "self",
            amount: 2
          }
        ]
      }
    ],
    permanentEffects: [
      {
        conditions: [
          { condition: "leaderTrait", trait: "Celestial Dragons", match: "exact" }
        ],
        actions: [
          {
            action: "modifyCost",
            paymentOnly: true,
            target: {
              player: "self",
              zones: ["hand"],
              count: { amount: "all" },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    { filter: "trait", value: "Holy Knights of God", match: "exact" },
                    { filter: "trait", value: "Five Elders", match: "exact" }
                  ]
                },
                { filter: "cardCategory", value: "character" },
                { filter: "cost", comparison: "gte", value: 2 }
              ]
            },
            value: -1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
