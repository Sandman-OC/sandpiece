// OP18-056, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-056",
  name: "Mr.13 & Ms.Friday",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Animal",
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-056",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnCharacterToDeck",
            amount: 1,
            position: "bottom",
            player: "self",
            filters: [
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              },
              {
                filter: "excludeSelf"
              }
            ]
          }
        ],
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1
          }
        ],
        optional: true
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
