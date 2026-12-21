// OP18-002, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-002",
  name: "Igaram",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "ranged",
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-002",
      rarity: "UC"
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
                value: "Alabasta",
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
