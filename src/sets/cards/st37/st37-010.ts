// ST37-010, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-010",
  name: "Koza",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 3000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "Alabasta"
  ],
  printings: [
    {
      id: "ST37-010",
      rarity: "C"
    },
    {
      id: "ST37-010_p1",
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
            amount: 1
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ]
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
