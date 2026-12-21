// EB05-008, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-008",
  name: "Luffy, Now's Your Chance",
  cardType: "event",
  color: [
    "red"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: [
    "The Seven Warlords of the Sea",
    "Kuja Pirates"
  ],
  printings: [
    {
      id: "EB05-008",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          { cost: "giveDon", amount: 1, donState: "active", recipientZones: ["leader"] },
          {
            cost: "revealFromHand",
            amount: 2,
            filters: [
              { filter: "cardCategory", value: "event" },
              { filter: "color", value: "red" }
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
              },
              filters: [
                {
                  filter: "state",
                  value: "rested"
                }
              ]
            },
            value: -7000,
            duration: "thisTurn"
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        conditions: [
          {
            condition: "notHasCard",
            player: "self",
            zone: "character",
            filters: [{ filter: "cost", comparison: "gte", value: 5 }]
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["leader", "character"], count: { amount: 1, upTo: true } },
            value: 4000,
            duration: "thisBattle"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
