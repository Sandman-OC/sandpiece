// OP18-079, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-079",
  name: "Spandam",
  cardType: "leader",
  color: [
    "black",
    "yellow"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 4,
  attribute: "slash",
  traits: [
    "CP9"
  ],
  printings: [
    {
      id: "OP18-079",
      rarity: "L"
    },
    {
      id: "OP18-079_p1",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 2
          },
          {
            cost: "restThisCard"
          },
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
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
