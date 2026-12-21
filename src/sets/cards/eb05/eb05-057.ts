// EB05-057, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-057",
  name: "Nojiko",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 2,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "East Blue"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-057",
      rarity: "R"
    },
    {
      id: "EB05-057_p1",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: { amount: 1 },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    { filter: "attribute", value: "special" },
                    { filter: "attribute", value: "wisdom" }
                  ]
                }
              ]
            },
            count: { amount: 1, upTo: true },
            donState: "rested"
          }
        ],
        oncePerTurn: true
      },
      {
        trigger: "trigger",
        conditions: [
          { condition: "lifeCount", player: "self", comparison: "lte", value: 2 }
        ],
        actions: [
          {
            action: "play",
            source: { player: "self", zone: "hand" },
            count: { amount: 1, upTo: true },
            filters: [
              { filter: "hasTrigger", value: true },
              { filter: "power", comparison: "lte", value: 6000 },
              { filter: "cardCategory", value: "character" }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
