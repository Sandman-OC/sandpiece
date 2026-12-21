// EB05-001, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-001",
  name: "Jewelry Bonney",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 5,
  power: 7000,
  attribute: "special",
  traits: [
    "Supernovas",
    "Bonney Pirates"
  ],
  printings: [
    {
      id: "EB05-001",
      rarity: "SR"
    },
    {
      id: "EB05-001_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Supernovas",
            match: "exact"
          }
        ],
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
              amount: 2,
              upTo: true
            },
            filters: [
              {
                filter: "power",
                comparison: "lte",
                value: 2000
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ]
      },
      {
        trigger: "activateMain",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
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
                  filter: "power",
                  comparison: "gte",
                  value: 6000
                }
              ]
            },
            value: -1000,
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
