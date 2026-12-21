// OP18-058, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-058",
  name: "This Kingdom is Doomed. You Can't Save It!",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 3,
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-058",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "returnCharacter",
            amount: 1
          }
        ],
        actions: [
          {
            action: "returnToDeck",
            target: {
              player: "any",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4
                }
              ]
            },
            position: "bottom"
          }
        ],
        optional: true
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "activateEffect",
            effectTrigger: "main"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
