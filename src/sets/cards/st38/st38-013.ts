// ST38-013, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-013",
  name: "Mr.5(Gem)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 6,
  power: 7000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-013",
      rarity: "C"
    },
    {
      id: "ST38-013_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "leaderTrait", trait: "Baroque Works", match: "includes" },
          {
            condition: "zoneCount",
            player: "opponent",
            zone: "character",
            comparison: "gte",
            value: 2,
            filters: [{ filter: "baseCost", comparison: "gte", value: 4 }]
          }
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "cost", comparison: "lte", value: 5 }]
            }
          }
        ]
      },
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "handCount",
            player: "opponent",
            comparison: "gte",
            value: 6
          }
        ],
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 2
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
