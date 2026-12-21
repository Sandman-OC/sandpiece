// EB05-033, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-033",
  name: "Nico Robin",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "EB05-033",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "leaderTrait", trait: "Straw Hat Crew", match: "exact" },
          { condition: "donFieldComparison", selfComparison: "lte", difference: 6 }
        ],
        actions: [
          { action: "draw", player: "self", amount: 3 },
          { action: "trashFromHand", player: "self", amount: 2 },
          { action: "addDon", count: { amount: 4, upTo: true }, state: "rested" }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
