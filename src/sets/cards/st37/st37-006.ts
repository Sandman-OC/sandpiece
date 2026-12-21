// ST37-006, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-006",
  name: "Portgas.D.Ace",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 8,
  power: 8000,
  attribute: "special",
  traits: [
    "Alabasta",
    "Whitebeard Pirates"
  ],
  printings: [
    {
      id: "ST37-006",
      rarity: "C"
    },
    {
      id: "ST37-006_p1",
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
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: -3000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
