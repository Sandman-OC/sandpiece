// OP18-064, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-064",
  name: "Saint Killingham",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "UC",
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
      id: "OP18-064",
      rarity: "UC"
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
        costs: [
          {
            cost: "returnDon",
            amount: 1
          }
        ],
        actions: [
          {
            action: "cannotAttack",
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 7000
                }
              ]
            },
            duration: "untilEndOfOpponentNextEndPhase"
          },
          {
            action: "cannotAttack",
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 5000
                }
              ]
            },
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ],
        optional: true
      },
      {
        trigger: "onKo",
        costs: [
          {
            cost: "returnDon",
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
      }
    ]
  }
} satisfies NewCardDefinition;
