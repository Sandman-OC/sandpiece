// OP18-054, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-054",
  name: "Mr.8 & Ms. Monday",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 2,
  power: 3000,
  counter: 2000,
  attribute: [
    "strike",
    "ranged"
  ],
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-054",
      rarity: "UC"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1
          }
        ],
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
            value: 1000,
            duration: "permanent"
          }
        ]
      }
    ],
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        target: {
          player: "self",
          zones: [
            "character"
          ],
          count: {
            amount: 1
          },
          filters: [
            {
              filter: "trait",
              value: "Baroque Works",
              match: "includes"
            }
          ]
        },
        source: "opponentEffect",
        replacementAction: {
          action: "trashFromHand",
          player: "self",
          amount: 1
        },
        conditions: [
          {
            condition: "turn",
            value: "opponent"
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
