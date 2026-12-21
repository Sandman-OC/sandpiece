// EB05-040, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-040",
  name: "You Need Me, Don't You?!!♡",
  cardType: "event",
  color: [
    "purple"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 0,
  traits: [
    "Donquixote Pirates"
  ],
  printings: [
    {
      id: "EB05-040",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
            donState: "active"
          }
        ],
        actions: [
          {
            action: "conditional",
            predicate: {
              condition: "leaderTrait",
              trait: "Donquixote Pirates",
              match: "exact"
            },
            whenTrue: [
              {
                action: "draw",
                player: "self",
                amount: 3
              },
              {
                action: "trashFromHand",
                player: "self",
                amount: 1
              }
            ]
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              }
            },
            value: 2000,
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
