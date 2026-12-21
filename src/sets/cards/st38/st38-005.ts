// ST38-005, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-005",
  name: "Miss Doublefinger(Zala)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 6000,
  attribute: "slash",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-005",
      rarity: "C"
    },
    {
      id: "ST38-005_p1",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rearrangeDeck",
            player: "self",
            count: 3,
            position: "topOrBottom"
          },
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
            action: "rearrangeDeck",
            player: "self",
            count: 3,
            position: "topOrBottom"
          },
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
      }
    ]
  }
} satisfies NewCardDefinition;
