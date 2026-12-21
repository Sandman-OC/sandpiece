// OP18-014, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-014",
  name: "Portgas.D.Ace",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 5000,
  attribute: "special",
  traits: [
    "Alabasta",
    "Whitebeard Pirates"
  ],
  printings: [
    {
      id: "OP18-014",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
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
                  value: "Alabasta",
                  match: "exact"
                }
              ]
            },
            keyword: "rush",
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
