// ST37-013, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-013",
  name: "Nefeltari Vivi & Karoo",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "SR",
  setId: "ST37",
  cost: 3,
  power: 0,
  counter: 1000,
  attribute: [
    "slash",
    "strike"
  ],
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "ST37-013",
      rarity: "SR"
    },
    {
      id: "ST37-013_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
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
                value: 5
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
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1
              }
            },
            count: {
              amount: 1,
              upTo: true
            },
            donState: "rested"
          },
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1,
            condition: {
              condition: "handCount",
              player: "opponent",
              comparison: "gte",
              value: 5
            }
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
