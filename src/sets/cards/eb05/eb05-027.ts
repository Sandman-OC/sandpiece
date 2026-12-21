// EB05-027, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-027",
  name: "Hibari",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "ranged",
  traits: [
    "Navy",
    "SWORD"
  ],
  printings: [
    {
      id: "EB05-027",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 3
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2
          },
          {
            action: "returnToDeck",
            target: {
              player: "any",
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
                  value: 2
                }
              ]
            },
            position: "bottom"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
