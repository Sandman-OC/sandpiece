// OP18-037, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-037",
  name: "Yokozuna",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 4,
  power: 2000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Water Seven"
  ],
  printings: [
    {
      id: "OP18-037",
      rarity: "UC"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: [
                "leader",
                "character",
                "stage",
                "costArea"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
