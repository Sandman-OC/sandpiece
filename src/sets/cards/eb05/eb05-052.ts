// EB05-052, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-052",
  name: "Gloriosa",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 4,
  power: 6000,
  attribute: "wisdom",
  traits: [
    "Amazon Lily",
    "Rocks Pirates"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-052",
      rarity: "SR"
    },
    {
      id: "EB05-052_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "trigger",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
