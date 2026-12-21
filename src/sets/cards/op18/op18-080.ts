// OP18-080, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-080",
  name: "Van Augur",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "ranged",
  traits: [
    "Egghead",
    "Blackbeard Pirates"
  ],
  printings: [
    {
      id: "OP18-080",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenCardTrashedFromHandByEffect",
        eventFilter: {
          player: "self",
          causedBy: "self",
          sourceFilters: [
            {
              filter: "cardCategory",
              value: "leader"
            },
            {
              filter: "name",
              value: "Marshall.D.Teach"
            }
          ]
        },
        conditions: [
          {
            condition: "turn",
            value: "your"
          },
          {
            condition: "notHasCard",
            player: "self",
            zone: "character",
            filters: [
              {
                filter: "name",
                value: "Van Augur"
              },
              {
                filter: "excludeSelf"
              }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ],
        oncePerTurn: true
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
