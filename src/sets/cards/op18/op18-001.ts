// OP18-001, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-001",
  name: "Karoo",
  cardType: "leader",
  color: [
    "red",
    "blue"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 4,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-001",
      rarity: "L"
    },
    {
      id: "OP18-001_p1",
      rarity: "L"
    }
  ],
  effects: {
    permanentEffects: [
      {
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: "all" },
              filters: [
                { filter: "trait", value: "Animal", match: "exact" },
                { filter: "trait", value: "Alabasta", match: "exact" }
              ]
            },
            keyword: "rush",
            duration: "permanent"
          },
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: "all" },
              filters: [
                { filter: "trait", value: "Animal", match: "exact" },
                { filter: "trait", value: "Alabasta", match: "exact" }
              ]
            },
            value: 1000,
            duration: "permanent"
          }
        ]
      }
    ],
    effects: [
      {
        trigger: "whenCharacterKod",
        eventFilter: {
          player: "self",
          filters: [
            { filter: "cardCategory", value: "character" },
            { filter: "trait", value: "Alabasta", match: "exact" }
          ]
        },
        oncePerTurn: true,
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
