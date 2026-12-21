// OP18-063, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-063",
  name: "Kiwi & Mozu",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 3,
  power: 1000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Water Seven",
    "The Franky Family"
  ],
  printings: [
    {
      id: "OP18-063",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "hasCard",
            player: "self",
            zone: "stage",
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 5
              }
            ]
          }
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "self",
              zones: [
                "stage"
              ],
              count: {
                amount: 1
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5
                }
              ]
            },
            thenActions: [
              {
                action: "addDon",
                count: {
                  amount: 1,
                  upTo: true
                },
                state: "rested"
              }
            ]
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
