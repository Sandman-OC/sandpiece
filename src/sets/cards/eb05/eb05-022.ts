// EB05-022, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-022",
  name: "Octopako",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Fish-Man",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-022",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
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
