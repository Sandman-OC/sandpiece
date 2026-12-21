// OP18-040, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-040",
  name: "Diable Jambe Flambé Shot",
  cardType: "event",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 4,
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "OP18-040",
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
                  filter: "state",
                  value: "rested"
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 7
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
            action: "rest",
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
                  value: 7
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
