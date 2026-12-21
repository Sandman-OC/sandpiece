// OP18-047, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-047",
  name: "Mr.1(Daz.Bonez)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 2,
  power: 3000,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Cross Guild",
    "Former Baroque Works"
  ],
  printings: [
    {
      id: "OP18-047",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    {
                      filter: "trait",
                      value: "Cross Guild",
                      match: "exact"
                    },
                    {
                      filter: "trait",
                      value: "Baroque Works",
                      match: "includes"
                    }
                  ]
                }
              ]
            },
            keyword: "unblockable",
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
