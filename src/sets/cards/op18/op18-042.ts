// OP18-042, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-042",
  name: "Hack",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  power: 4000,
  attribute: "strike",
  traits: [
    "Fish-Man",
    "Dressrosa",
    "Revolutionary Army"
  ],
  printings: [
    {
      id: "OP18-042",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1
          }
        ]
      },
      {
        trigger: "activateMain",
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1
              },
              filters: [
                {
                  filter: "trait",
                  value: "Dressrosa",
                  match: "exact"
                }
              ]
            },
            count: {
              amount: 1,
              upTo: true
            },
            donState: "rested"
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
