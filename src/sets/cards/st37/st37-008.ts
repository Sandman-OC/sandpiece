// ST37-008, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-008",
  name: "Roronoa Zoro",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 4000,
  attribute: "slash",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-008",
      rarity: "C"
    },
    {
      id: "ST37-008_p1",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            },
            value: 1000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
