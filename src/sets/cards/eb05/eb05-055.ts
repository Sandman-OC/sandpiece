// EB05-055, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-055",
  name: "Nami",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 5,
  power: 6000,
  attribute: "wisdom",
  traits: [
    "East Blue",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-055",
      rarity: "SR"
    },
    {
      id: "EB05-055_p1",
      rarity: "SR"
    },
    {
      id: "EB05-055_p2",
      rarity: "SR"
    },
    {
      id: "EB05-055_p3",
      rarity: "SR"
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
          },
          {
            condition: "leaderAttribute",
            attribute: "wisdom"
          }
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: [
                "deck"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            position: "top"
          }
        ]
      },
      {
        trigger: "trigger",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "playThisCard",
            condition: {
              condition: "lifeCount",
              player: "self",
              comparison: "lte",
              value: 2
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
