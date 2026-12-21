// OP18-105, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-105",
  name: "Spandam",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  power: 1000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-105",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "trigger",
        conditions: [
          { condition: "leaderTrait", trait: "CP", match: "includes" }
        ],
        actions: [
          {
            action: "activateEffect",
            effectTrigger: "trigger",
            target: {
              player: "self",
              zones: ["hand"],
              count: { amount: 1, upTo: true },
              filters: [
                { filter: "trait", value: "CP", match: "includes" },
                { filter: "excludeName", value: "Spandam" }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
