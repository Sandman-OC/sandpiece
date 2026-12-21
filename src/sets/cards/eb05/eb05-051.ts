// EB05-051, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-051",
  name: "Ahiru",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "ranged",
  traits: [
    "Revolutionary Army"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-051",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rest",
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
                  filter: "dynamicCost",
                  comparison: "lte",
                  source: "totalLifeCount"
                }
              ]
            }
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "playThisCard"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
