// OP18-021, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-021",
  name: "Franky",
  cardType: "leader",
  color: [
    "green",
    "purple"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 4,
  attribute: "strike",
  traits: [
    "Water Seven",
    "The Franky Family",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-021",
      rarity: "L"
    },
    {
      id: "OP18-021_p1",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnDon",
            amount: 1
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
                filter: "cost",
                comparison: "lte",
                value: 5
              },
              {
                filter: "cardCategory",
                value: "stage"
              }
            ]
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
