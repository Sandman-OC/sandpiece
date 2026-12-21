// EB05-020, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-020",
  name: "My name is Shirahoshi!!",
  cardType: "event",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-020",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "restCards",
            amount: 1,
            filters: [
              {
                filter: "cardCategory",
                value: "leader"
              },
              { filter: "name", value: "Shirahoshi" }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
