// EB05-013, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-013",
  name: "Shirley",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-013",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
        costs: [{ cost: "restDon", amount: 1 }],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader"],
              count: { amount: 1 },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    { filter: "trait", value: "Fish-Man", match: "exact" },
                    { filter: "trait", value: "Merfolk", match: "exact" }
                  ]
                }
              ]
            },
            value: 2000,
            duration: "thisBattle"
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
