// ST38-010, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-010",
  name: "Mr.2.Bon.Kurei(Bentham)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 2000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-010",
      rarity: "C"
    },
    {
      id: "ST38-010_p1",
      rarity: "C"
    }
  ],
  effects: {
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
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
