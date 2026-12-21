// EB05-054, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-054",
  name: "Charlotte Brulee",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Big Mom Pirates"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-054",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "trigger",
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand"
            },
            count: {
              amount: 2,
              upTo: true
            },
            filters: [
              {
                filter: "power",
                comparison: "eq",
                value: 4000
              },
              {
                filter: "trait",
                value: "Big Mom Pirates",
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
