// ST38-017, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-017",
  name: "I've Won. Soon the Poison Will Start to Take Effect.",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "ST38-017",
      rarity: "C"
    },
    {
      id: "ST38-017_p1",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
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
                  value: 5
                }
              ]
            }
          },
          {
            action: "ko",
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
                  value: "Baroque Works",
                  match: "includes"
                }
              ]
            }
          }
        ]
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
