// OP18-041, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-041",
  name: "Ms. All Sunday",
  cardType: "leader",
  color: [
    "blue"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 5,
  attribute: "wisdom",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-041",
      rarity: "L"
    },
    {
      id: "OP18-041_p1",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenCharacterKod",
        eventFilter: {
          player: "self",
          filters: [
            {
              filter: "trait",
              value: "Baroque Works",
              match: "includes"
            },
            {
              filter: "basePower",
              comparison: "gte",
              value: 3000
            }
          ]
        },
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
