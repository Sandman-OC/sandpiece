// ST38-002, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-002",
  name: "Ms. Wednesday",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-002",
      rarity: "C"
    },
    {
      id: "ST38-002_p1",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
