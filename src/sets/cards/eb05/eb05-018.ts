// EB05-018, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-018",
  name: "Rebecca",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 1000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Dressrosa"
  ],
  printings: [
    {
      id: "EB05-018",
      rarity: "R"
    },
    {
      id: "EB05-018_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "freeze",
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
                  filter: "state",
                  value: "rested"
                },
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
