// OP18-010, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-010",
  name: "Tony Tony.Chopper",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 4,
  power: 5000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-010",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: [
                "trash"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cardCategory",
                  value: "character"
                },
                {
                  filter: "power",
                  comparison: "lte",
                  value: 4000
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
