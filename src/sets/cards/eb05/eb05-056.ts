// EB05-056, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-056",
  name: "Nico Olvia",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Ohara"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-056",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
            filters: [
              {
                filter: "hasTrigger",
                value: true
              }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
            condition: {
              condition: "leaderName",
              name: "Nico Robin"
            }
          }
        ],
        optional: true
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "playThisCard"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
