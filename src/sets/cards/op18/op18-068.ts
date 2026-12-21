// OP18-068, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-068",
  name: "Senor Pink",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 8,
  power: 9000,
  attribute: "special",
  traits: [
    "Donquixote Pirates"
  ],
  printings: [
    {
      id: "OP18-068",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 1
          }
        ],
        actions: [
          {
            action: "cannotBeRested",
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
                  filter: "cost",
                  comparison: "lte",
                  value: 7
                }
              ]
            },
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ],
        optional: true
      }
    ],
    replacementEffects: [
      {
        replacedEvent: "ko",
        eventFilter: {
          targetSelf: true
        },
        replacementAction: {
          action: "returnDon",
          player: "self",
          amount: 1
        },
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
