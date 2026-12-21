// OP18-102, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-102",
  name: "Jerry",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "CP6"
  ],
  printings: [
    {
      id: "OP18-102",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
