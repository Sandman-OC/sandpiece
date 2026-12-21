// EB05-017, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-017",
  name: "Mermaid Cafe Dancers",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-017",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
        costs: [{ cost: "restDon", amount: 1 }, { cost: "trashThisCard" }],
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
            value: 4000,
            duration: "thisBattle"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
