// EB05-024, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-024",
  name: "Little Sadi",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Impel Down"
  ],
  printings: [
    {
      id: "EB05-024",
      rarity: "R"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Impel Down",
            match: "exact"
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
            keyword: "blocker",
            duration: "permanent"
          },
          {
            action: "modifyCost",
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
            value: 2,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
