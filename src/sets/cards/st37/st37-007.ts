// ST37-007, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-007",
  name: "Monkey.D.Luffy",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "SR",
  setId: "ST37",
  cost: 7,
  power: 9000,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-007",
      rarity: "SR"
    },
    {
      id: "ST37-007_p1",
      rarity: "SR"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ],
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "negateEffects",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 10000
                }
              ]
            },
            duration: "thisTurn"
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
