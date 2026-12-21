// OP18-017, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-017",
  name: "Roronoa Zoro",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  power: 4000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-017",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "trait",
                  value: "Alabasta",
                  match: "exact"
                }
              ]
            },
            keyword: "rush",
            duration: "thisTurn"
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
              value: "Alabasta",
              match: "exact"
            }
          ]
        },
        source: "opponentEffect",
        replacementAction: {
          action: "modifyPower",
          target: {
            player: "self",
            zones: [
              "leader"
            ],
            count: {
              amount: 1
            }
          },
          value: -2000,
          duration: "thisTurn"
        },
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
