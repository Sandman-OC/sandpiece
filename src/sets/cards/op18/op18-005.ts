// OP18-005, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-005",
  name: "Kung Fu Jugon",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-005",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [{ condition: "turn", value: "your" }],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            value: 1000,
            // Counted among its player's Characters, itself included.
            valuePerCardGroup: {
              size: 1,
              target: {
                player: "self",
                zones: ["character"],
                count: { amount: "all" },
                filters: [{ filter: "name", value: "Kung Fu Jugon" }]
              }
            },
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
