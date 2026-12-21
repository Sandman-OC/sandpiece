// ST38-009, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-009",
  name: "Mr.1(Daz.Bonez)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  attribute: "slash",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-009",
      rarity: "C"
    },
    {
      id: "ST38-009_p1",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "trash",
            comparison: "gte",
            value: 10
          }
        ],
        actions: [
          {
            action: "grantKeyword",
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
            keyword: "rush",
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
