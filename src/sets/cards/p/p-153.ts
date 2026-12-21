// P-153, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "P-153",
  name: "Portgas.D.Ace",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "P",
  setId: "P",
  cost: 6,
  power: 8000,
  attribute: "special",
  traits: [
    "Whitebeard Pirates"
  ],
  printings: [
    {
      id: "P-153",
      rarity: "P"
    }
  ],
  effects: {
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
                amount: 2,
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
