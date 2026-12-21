// OP18-118, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-118",
  name: "Monkey.D.Luffy",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "SEC",
  setId: "OP18",
  cost: 9,
  power: 10000,
  attribute: "strike",
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-118",
      rarity: "SEC"
    },
    {
      id: "OP18-118_p1",
      rarity: "SEC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "costArea"
              ],
              count: {
                amount: 3,
                upTo: true
              }
            }
          },
          {
            action: "cannotBeRested",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
      },
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["leader", "character", "stage"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "trait", value: "Water Seven", match: "exact" }]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
