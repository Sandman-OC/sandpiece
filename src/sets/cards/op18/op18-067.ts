// OP18-067, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-067",
  name: "Charlotte Smoothie",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Big Mom Pirates"
  ],
  printings: [
    {
      id: "OP18-067",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
            filters: [
              {
                filter: "trait",
                value: "Big Mom Pirates",
                match: "exact"
              }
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
