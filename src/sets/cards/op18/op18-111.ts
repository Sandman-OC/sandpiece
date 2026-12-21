// OP18-111, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-111",
  name: "Momonga",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 7,
  power: 7000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Vice Admiral",
    "Navy"
  ],
  printings: [
    {
      id: "OP18-111",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ]
  }
} satisfies NewCardDefinition;
