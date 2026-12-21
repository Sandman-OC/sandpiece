// OP18-083, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-083",
  name: "Saint Killingham",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-083",
      rarity: "R"
    },
    {
      id: "OP18-083_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "turn",
            value: "your"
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
                filter: "name",
                value: "Sleeptids"
              }
            ]
          }
        ]
      },
      {
        trigger: "onKo",
        costs: [
          {
            cost: "trashFromHand",
            amount: 2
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
      }
    ]
  }
} satisfies NewCardDefinition;
