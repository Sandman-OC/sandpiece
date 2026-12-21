// OP18-045, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-045",
  name: "Mr.Prince",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  alternateNames: [
    "Sanji"
  ],
  printings: [
    {
      id: "OP18-045",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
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
            valuePerCardGroup: {
              size: 5,
              target: {
                player: "self",
                zones: [
                  "trash"
                ],
                count: {
                  amount: "all"
                },
                filters: [
                  {
                    filter: "cardCategory",
                    value: "event"
                  }
                ]
              }
            },
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
