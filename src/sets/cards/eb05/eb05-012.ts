// EB05-012, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-012",
  name: "Camie",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 3,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-012",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 6
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
