// OP18-119, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-119",
  name: "Saint Shamrock",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "SEC",
  setId: "OP18",
  cost: 8,
  power: 9000,
  attribute: "slash",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-119",
      rarity: "SEC"
    },
    {
      id: "OP18-119_p1",
      rarity: "SEC"
    },
    {
      id: "OP18-119_p2",
      rarity: "SEC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "trash"
            },
            count: {
              amount: 1
            },
            self: true
          }
        ],
        optional: true
      },
      {
        trigger: "activateMain",
        conditions: [
          {
            condition: "playedThisTurn"
          }
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "trash"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 6
              },
              {
                filter: "trait",
                value: "Holy Knights of God",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
