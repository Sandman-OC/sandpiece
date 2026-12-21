// OP18-073, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-073",
  name: "T-Bone",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 5,
  power: 7000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Water Seven",
    "Navy"
  ],
  printings: [
    {
      id: "OP18-073",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
