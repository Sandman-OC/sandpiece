// OP18-003, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-003",
  name: "Sea Cat",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-003",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
