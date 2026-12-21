// EB05-006, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-006",
  name: "Miss Buckingham Stussy",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 2,
  power: 2000,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Rocks Pirates"
  ],
  printings: [
    {
      id: "EB05-006",
      rarity: "SR"
    },
    {
      id: "EB05-006_p1",
      rarity: "SR"
    },
    {
      id: "EB05-006_p2",
      rarity: "SP"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [{ cost: "addLifeToHand", amount: 1, position: "top" }],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "modifyPower",
                  target: { player: "any", zones: ["character"], count: { amount: 1, upTo: true } },
                  value: 3000,
                  duration: "thisTurn"
                }
              ],
              [
                {
                  action: "modifyPower",
                  target: { player: "any", zones: ["character"], count: { amount: 1, upTo: true } },
                  value: -4000,
                  duration: "thisTurn"
                }
              ]
            ]
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
