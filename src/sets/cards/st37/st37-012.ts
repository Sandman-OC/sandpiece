// ST37-012, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-012",
  name: "Chaka & Pell",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 5,
  power: 6000,
  attribute: "slash",
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "ST37-012",
      rarity: "C"
    },
    {
      id: "ST37-012_p1",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ],
    effects: [
      {
        trigger: "onOpponentAttack",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        postCostConditions: [
          { condition: "leaderTrait", trait: "Alabasta", match: "exact" }
        ],
        actions: [
          {
            action: "changeBattleTarget",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: 1 },
              self: true
            }
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
