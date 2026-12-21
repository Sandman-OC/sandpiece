// EB05-028, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-028",
  name: "Boa Hancock",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Impel Down",
    "The Seven Warlords of the Sea",
    "Kuja Pirates"
  ],
  printings: [
    {
      id: "EB05-028",
      rarity: "R"
    },
    {
      id: "EB05-028_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "handCount", player: "opponent", comparison: "gte", value: 9 }
        ],
        actions: [
          { action: "trashFromHand", player: "opponent", amount: 4 }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
