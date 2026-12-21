// OP18-004, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-004",
  name: "Karoo",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-004",
      rarity: "R"
    },
    {
      id: "OP18-004_p1",
      rarity: "R"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [{ condition: "cardState", target: "this", property: "power", comparison: "gte", value: 5000 }],
        actions: [
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "rush",
            duration: "permanent"
          }
        ]
      },
      {
        conditions: [{ condition: "cardState", target: "this", property: "power", comparison: "gte", value: 6000 }],
        actions: [
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "banish",
            duration: "permanent"
          }
        ]
      },
      {
        conditions: [{ condition: "cardState", target: "this", property: "power", comparison: "gte", value: 7000 }],
        actions: [
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "unblockable",
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
