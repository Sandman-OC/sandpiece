// OP18-043, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-043",
  name: "Accelegator",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta",
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-043",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
