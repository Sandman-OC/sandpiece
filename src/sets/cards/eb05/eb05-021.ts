// EB05-021, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-021",
  name: "Alvida",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 9,
  power: 7000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Cross Guild"
  ],
  printings: [
    {
      id: "EB05-021",
      rarity: "SR"
    },
    {
      id: "EB05-021_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 1,
              upTo: true
            },
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 8
              },
              {
                filter: "trait",
                value: "Cross Guild",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          },
          {
            action: "playRestriction",
            restriction: "cannotPlay",
            filters: [
              {
                filter: "cardCategory",
                value: "character"
              }
            ],
            duration: "thisTurn"
          }
        ]
      },
      {
        trigger: "whenAttacking",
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
              }
            },
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
