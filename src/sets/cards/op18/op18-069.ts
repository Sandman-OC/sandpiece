// OP18-069, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-069",
  name: "Sodomu & Gomora",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  power: 2000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Animal",
    "Water Seven",
    "The Franky Family"
  ],
  printings: [
    {
      id: "OP18-069",
      rarity: "C"
    }
  ],
  effects: {
    replacementEffects: [
      {
        replacedEvent: "ko",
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
              value: "The Franky Family",
              match: "exact"
            }
          ]
        },
        replacementAction: {
          action: "sequence",
          actions: [
            {
              action: "returnDon",
              player: "self",
              amount: 1
            },
            {
              action: "rest",
              target: {
                player: "self",
                zones: [
                  "character"
                ],
                count: {
                  amount: 1
                },
                self: true
              }
            }
          ]
        }
      }
    ]
  }
} satisfies NewCardDefinition;
