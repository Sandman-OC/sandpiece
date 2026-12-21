// ST37-009, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-009",
  name: "Igaram",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "ranged",
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "ST37-009",
      rarity: "C"
    },
    {
      id: "ST37-009_p1",
      rarity: "C"
    }
  ],
  effects: {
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
              value: "Alabasta",
              match: "exact"
            }
          ]
        },
        source: "opponentEffect",
        replacementAction: {
          action: "returnToDeck",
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
          position: "bottom"
        }
      }
    ]
  }
} satisfies NewCardDefinition;
