// OP18-093, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-093",
  name: "Sleeptids",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 9,
  power: 3000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Elbaph"
  ],
  printings: [
    {
      id: "OP18-093",
      rarity: "R"
    },
    {
      id: "OP18-093_p1",
      rarity: "R"
    },
    {
      id: "OP18-093_p2",
      rarity: "R"
    }
  ],
  effects: {
    deckBuildingRules: [
      {
        rule: "unlimitedCopies"
      }
    ],
    keywords: [
      "blocker"
    ]
  }
} satisfies NewCardDefinition;
