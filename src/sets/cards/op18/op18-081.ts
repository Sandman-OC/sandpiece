// OP18-081, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-081",
  name: "Oars",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 10,
  power: 11000,
  attribute: "strike",
  traits: [
    "Giant",
    "Thriller Bark Pirates"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-081",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "trigger",
        actions: [
          {
            action: "play",
            source: { player: "self", zone: "trash" },
            count: { amount: 1, upTo: true },
            filters: [
              { filter: "cost", comparison: "lte", value: 4 },
              { filter: "trait", value: "Thriller Bark Pirates", match: "exact" },
              { filter: "cardCategory", value: "character" }
            ],
            playState: "rested"
          }
        ]
      }
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "hasCard",
            player: "self",
            zone: "character",
            filters: [{ filter: "name", value: "Gecko Moria" }]
          }
        ],
        actions: [
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "doubleAttack",
            duration: "permanent"
          },
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "blocker",
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
