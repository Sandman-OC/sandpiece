// OP18-108, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-108",
  name: "Funkfreed",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 1000,
  attribute: "slash",
  traits: [
    "CP9"
  ],
  printings: [
    {
      id: "OP18-108",
      rarity: "UC"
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
                filter: "trait",
                value: "CP",
                match: "includes"
              }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          }
        ],
        optional: true
      },
      {
        trigger: "activateMain",
        costs: [{ cost: "restThisCard" }],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "name", value: "Spandam" }]
            },
            value: 1000,
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
