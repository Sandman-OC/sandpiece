// OP18-031, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-031",
  name: "Nico Robin",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-031",
      rarity: "SR"
    },
    {
      id: "OP18-031_p1",
      rarity: "SR"
    },
    {
      id: "OP18-031_p2",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "leader",
                "character",
                "stage"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "trait",
                  value: "Water Seven",
                  match: "exact"
                }
              ]
            }
          },
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "costArea"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            }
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
          }
        },
        source: "opponentEffect",
        replacementAction: {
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
        },
        conditions: [
          {
            condition: "turn",
            value: "opponent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
