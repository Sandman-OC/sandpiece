// EB05-044, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-044",
  name: "Ms. Father's Day",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 2,
  power: 2000,
  counter: 2000,
  attribute: "ranged",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "EB05-044",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "leaderTrait", trait: "Baroque Works", match: "includes" },
          {
            condition: "hasCard",
            player: "opponent",
            zone: "character",
            filters: [{ filter: "cost", comparison: "eq", value: 0 }]
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: { player: "opponent", zones: ["leader"], count: { amount: 1 } },
            value: -1000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
