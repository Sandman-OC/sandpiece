// EB05-031, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-031",
  name: "Vinsmoke Reiju",
  cardType: "character",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "special",
  traits: [
    "The Vinsmoke Family",
    "GERMA 66"
  ],
  printings: [
    {
      id: "EB05-031",
      rarity: "R"
    },
    {
      id: "EB05-031_p1",
      rarity: "SP"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          { cost: "returnDon", amount: 1 }
        ],
        actions: [
          {
            action: "trashFromDeck",
            player: "self",
            amount: 10,
            condition: { condition: "leaderTrait", trait: "The Vinsmoke Family", match: "exact" }
          }
        ],
        optional: true
      },
      {
        trigger: "activateMain",
        costs: [
          { cost: "trashThisCard" }
        ],
        actions: [
          {
            action: "addDon",
            condition: {
              condition: "hasCard",
              player: "opponent",
              zone: "character",
              filters: [
                { filter: "basePower", comparison: "gte", value: 8000 }
              ]
            },
            count: { amount: 4, upTo: true },
            state: "active"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
