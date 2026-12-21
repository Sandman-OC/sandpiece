// P-154, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "P-154",
  name: "Monkey.D.Luffy",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "P",
  setId: "P",
  cost: 6,
  power: 8000,
  attribute: "strike",
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "P-154",
      rarity: "P"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "restDon",
            amount: 3
          }
        ],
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
                filter: "power",
                comparison: "lte",
                value: 8000
              },
              {
                filter: "name",
                value: "Portgas.D.Ace"
              }
            ],
            condition: {
              condition: "leaderName",
              name: "Portgas.D.Ace"
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
