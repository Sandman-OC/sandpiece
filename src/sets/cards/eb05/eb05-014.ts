// EB05-014, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-014",
  name: "Shirahoshi",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "SR",
  setId: "EB05",
  cost: 1,
  power: 0,
  attribute: "wisdom",
  traits: [
    "Merfolk",
    "Fish-Man Island"
  ],
  printings: [
    {
      id: "EB05-014",
      rarity: "SR"
    },
    {
      id: "EB05-014_p1",
      rarity: "SR"
    },
    {
      id: "EB05-014_p2",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
            source: { player: "self", zone: "deck" },
            revealCount: { amount: 2, upTo: true },
            revealFilters: [
              {
                filter: "anyOf",
                filters: [
                  { filter: "name", value: "Megalo" },
                  { filter: "trait", value: "Neptunian", match: "exact" }
                ]
              }
            ],
            revealDestination: "hand",
            remainderPosition: "trash"
          }
        ]
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restThisCard"
          }
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "trait",
                  value: "Neptunian",
                  match: "exact"
                },
                {
                  filter: "power",
                  comparison: "lte",
                  value: 6000
                }
              ]
            },
            keyword: "rush",
            duration: "thisTurn"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
