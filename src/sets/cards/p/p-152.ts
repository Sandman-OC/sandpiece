// P-152, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "P-152",
  name: "Edward.Newgate",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "P",
  setId: "P",
  cost: 10,
  power: 12000,
  attribute: "special",
  traits: [
    "The Four Emperors",
    "Whitebeard Pirates"
  ],
  printings: [
    {
      id: "P-152",
      rarity: "P"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: "all"
              }
            },
            value: 2000,
            duration: "thisTurn"
          },
          {
            action: "ko",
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
                  filter: "power",
                  comparison: "lte",
                  value: 3000
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
