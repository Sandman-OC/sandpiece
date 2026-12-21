// ST37-011, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-011",
  name: "Smoker",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 6,
  power: 8000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Alabasta",
    "Navy"
  ],
  printings: [
    {
      id: "ST37-011",
      rarity: "C"
    },
    {
      id: "ST37-011_p1",
      rarity: "C"
    }
  ]
} satisfies NewCardDefinition;
