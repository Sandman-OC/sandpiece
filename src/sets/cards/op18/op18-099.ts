// OP18-099, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-099",
  name: "Kaku",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 7,
  power: 9000,
  attribute: "slash",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-099",
      rarity: "R"
    },
    {
      id: "OP18-099_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["hand"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "trait", value: "CP", match: "includes" }]
            },
            position: "choice",
            faceUp: true
          }
        ]
      },
      {
        trigger: "trigger",
        conditions: [
          { condition: "leaderTrait", trait: "CP", match: "includes" }
        ],
        actions: [
          { action: "draw", player: "self", amount: 1 },
          {
            action: "returnToDeck",
            target: {
              player: "any",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "cost", comparison: "lte", value: 8 }]
            },
            position: "bottom"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
