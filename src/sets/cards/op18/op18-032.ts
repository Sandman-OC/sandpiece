// OP18-032, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-032",
  name: "Buggy",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "slash",
  traits: [
    "East Blue",
    "Buggy Pirates"
  ],
  printings: [
    {
      id: "OP18-032",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "freeze",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "state",
                  value: "rested"
                },
                { filter: "power", comparison: "lte", value: 8000 }
              ]
            }
          }
        ]
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "freeze",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "state",
                  value: "rested"
                },
                { filter: "power", comparison: "lte", value: 8000 }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
