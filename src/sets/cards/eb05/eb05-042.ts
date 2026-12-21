// EB05-042, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-042",
  name: "Shinobu",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Land of Wano"
  ],
  printings: [
    {
      id: "EB05-042",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
