// OP18-034, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-034",
  name: "Franky",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "SR",
  setId: "OP18",
  cost: 6,
  power: 7000,
  attribute: "strike",
  traits: [
    "Water Seven",
    "The Franky Family",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-034",
      rarity: "SR"
    },
    {
      id: "OP18-034_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
                filter: "anyOf",
                filters: [
                  {
                    filter: "trait",
                    value: "The Franky Family",
                    match: "exact"
                  },
                  {
                    filter: "trait",
                    value: "Straw Hat Crew",
                    match: "exact"
                  }
                ]
              }
            ]
          },
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "cost", comparison: "lte", value: 6 }]
            },
            condition: {
              condition: "hasCard",
              player: "self",
              zone: "stage",
              filters: [{ filter: "cost", comparison: "gte", value: 5 }]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
