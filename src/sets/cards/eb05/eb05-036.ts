// EB05-036, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-036",
  name: "Tsuru",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 4,
  power: 0,
  counter: 1000,
  attribute: "special",
  traits: [
    "Navy"
  ],
  printings: [
    {
      id: "EB05-036",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "leaderTrait", trait: "Navy", match: "exact" }
        ],
        actions: [
          { action: "draw", player: "self", amount: 1 },
          { action: "addDon", count: { amount: 1, upTo: true }, state: "rested" }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
