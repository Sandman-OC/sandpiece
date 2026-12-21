// OP18-016, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-016",
  name: "Monkey.D.Luffy",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 6,
  power: 7000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-016",
      rarity: "C"
    }
  ],
  effects: {
    keywords: [
      "banish"
    ],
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
                filter: "power",
                comparison: "lte",
                value: 6000
              },
              {
                filter: "trait",
                value: "Alabasta",
                match: "exact"
              },
              {
                filter: "cardCategory",
                value: "character"
              }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
