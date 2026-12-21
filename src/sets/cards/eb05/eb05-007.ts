// EB05-007, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-007",
  name: "Monet",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 2,
  power: 1000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Punk Hazard",
    "Donquixote Pirates"
  ],
  printings: [
    {
      id: "EB05-007",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "revealFromHand",
            amount: 3,
            filters: [
              {
                filter: "anyOf",
                filters: [
                  { filter: "cardCategory", value: "event" },
                  { filter: "trait", value: "Punk Hazard", match: "exact" }
                ]
              }
            ]
          }
        ],
        actions: [{ action: "draw", player: "self", amount: 1 }],
        optional: true
      },
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            },
            value: 5000,
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
