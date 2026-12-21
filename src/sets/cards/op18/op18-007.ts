// OP18-007, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-007",
  name: "Smoker",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  power: 5000,
  counter: 1000,
  attribute: "special",
  traits: [
    "Alabasta",
    "Navy"
  ],
  printings: [
    {
      id: "OP18-007",
      rarity: "C"
    }
  ],
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Navy",
            match: "exact"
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
                amount: 1
              },
              self: true
            },
            keyword: "banish",
            duration: "permanent"
          },
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: 1
              },
              self: true
            },
            value: 1000,
            duration: "permanent"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
