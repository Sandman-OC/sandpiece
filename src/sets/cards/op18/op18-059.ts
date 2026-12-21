// OP18-059, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-059",
  name: "I Pray For Your Success.",
  cardType: "event",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 0,
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-059",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "restDon",
            amount: 1
          },
          {
            cost: "trashFromHand",
            amount: 1,
            filters: [
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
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
            value: 3000,
            duration: "thisBattle"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
