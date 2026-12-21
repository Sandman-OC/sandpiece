// OP18-100, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-100",
  name: "Kalifa",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 6,
  power: 7000,
  counter: 1000,
  attribute: "special",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-100",
      rarity: "SR"
    },
    {
      id: "OP18-100_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          { action: "draw", player: "self", amount: 1 },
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
            action: "rest",
            target: { player: "opponent", zones: ["leader", "character"], count: { amount: 1, upTo: true } }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
