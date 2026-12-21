// ST38-001, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-001",
  name: "Mr.0(Crocodile)",
  cardType: "leader",
  color: [
    "blue",
    "black"
  ],
  rarity: "L",
  setId: "ST38",
  power: 5000,
  life: 4,
  attribute: "special",
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-001",
      rarity: "L"
    },
    {
      id: "ST38-001_p1",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ],
        optional: true
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "koCharacter",
            amount: 1,
            filters: [
              { filter: "trait", value: "Baroque Works", match: "includes" },
              { filter: "baseCost", comparison: "gte", value: 3 }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
