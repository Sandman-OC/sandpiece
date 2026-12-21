// OP18-009, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-009",
  name: "Super Spot-Billed Duck Troops",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 4,
  power: 5000,
  attribute: "strike",
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-009",
      rarity: "R"
    }
  ],
  effects: {
    keywords: [
      "rush"
    ],
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard"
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
                filter: "name",
                value: "Karoo"
              }
            ],
            condition: {
              condition: "donFieldCount",
              player: "self",
              comparison: "gte",
              value: 9
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
