// ST38-003, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-003",
  name: "Ms. All Sunday",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "SR",
  setId: "ST38",
  cost: 5,
  power: 6000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-003",
      rarity: "SR"
    },
    {
      id: "ST38-003_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1
          }
        ]
      },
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
                filter: "excludeName",
                value: "Ms. All Sunday"
              },
              {
                filter: "cost",
                comparison: "lte",
                value: 5
              },
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          },
          {
            action: "modifyPower",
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
            value: -2000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
