// OP18-113, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-113",
  name: "Rob Lucci",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 8,
  power: 10000,
  attribute: "strike",
  traits: [
    "CP9"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-113",
      rarity: "SR"
    },
    {
      id: "OP18-113_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "removeFromLife",
            player: "opponent",
            count: {
              amount: 1,
              upTo: true
            },
            destination: "trash"
          }
        ]
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "removeFromLife",
            player: "opponent",
            count: {
              amount: 1,
              upTo: true
            },
            destination: "trash"
          }
        ]
      },
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "CP",
            match: "includes"
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          },
          {
            action: "returnToDeck",
            target: {
              player: "any",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 8
                }
              ]
            },
            position: "bottom"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
