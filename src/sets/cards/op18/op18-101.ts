// OP18-101, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-101",
  name: "Kumadori",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 4,
  power: 6000,
  attribute: "strike",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-101",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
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
          {
            action: "choice",
            options: [
              [
                {
                  action: "ko",
                  target: {
                    player: "opponent",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 6 }]
                  }
                }
              ],
              [
                {
                  action: "rest",
                  target: {
                    player: "opponent",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 6 }]
                  }
                }
              ]
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
