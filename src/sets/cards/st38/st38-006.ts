// ST38-006, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-006",
  name: "Miss.Valentine(Mikita)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-006",
      rarity: "C"
    },
    {
      id: "ST38-006_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Baroque Works",
            match: "includes"
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
