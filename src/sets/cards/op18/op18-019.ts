// OP18-019, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-019",
  name: "Quack!!!",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  traits: [
    "Animal",
    "Alabasta"
  ],
  printings: [
    {
      id: "OP18-019",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [
          {
            condition: "notHasCard",
            player: "self",
            zone: "character",
            filters: [
              {
                filter: "basePower",
                comparison: "gte",
                value: 7000
              }
            ]
          }
        ],
        actions: [
          {
            action: "modifyPower",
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
            value: -3000,
            duration: "thisTurn"
          }
        ]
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
            value: 3000,
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
