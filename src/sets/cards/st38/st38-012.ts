// ST38-012, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-012",
  name: "Mr.4(Babe)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-012",
      rarity: "C"
    },
    {
      id: "ST38-012_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnTrashToDeck",
            amount: 2,
            position: "bottom",
            filters: [
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              }
            ]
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
            value: 2000,
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
