// OP18-018, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-018",
  name: "Let's Go, Karoo!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  traits: [
    "Alabasta"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-018",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "character"
              ],
              count: {
                amount: "all"
              },
              filters: [
                {
                  filter: "trait",
                  value: "Alabasta",
                  match: "exact"
                }
              ]
            },
            value: 1000,
            duration: "thisTurn"
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: 2000,
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
