// EB05-004, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-004",
  name: "Baby 5",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 6000,
  attribute: "special",
  traits: [
    "Punk Hazard",
    "Donquixote Pirates"
  ],
  printings: [
    {
      id: "EB05-004",
      rarity: "R"
    },
    {
      id: "EB05-004_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          { cost: "revealFromHand", amount: 2, filters: [{ filter: "cardCategory", value: "event" }] }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          }
        ],
        optional: true
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "power",
                comparison: "lte",
                value: 6000
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ],
            playState: "rested"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
