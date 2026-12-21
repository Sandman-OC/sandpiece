// EB05-038, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-038",
  name: "Russian",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Senor Pink's Wife"
  ],
  printings: [
    {
      id: "EB05-038",
      rarity: "C"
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
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "name",
                  value: "Senor Pink"
                }
              ]
            },
            value: 3000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
