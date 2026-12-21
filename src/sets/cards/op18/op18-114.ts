// OP18-114, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-114",
  name: "Wanze",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  attribute: "slash",
  traits: [
    "CP7"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-114",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rearrangeLife",
            player: "self"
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
                  value: 5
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
