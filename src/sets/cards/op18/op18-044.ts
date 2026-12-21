// OP18-044, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-044",
  name: "Mr.Beans & Miss.Katherina",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-044",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ]
      }
    ],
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
    ]
  }
} satisfies NewCardDefinition;
