// OP18-039, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-039",
  name: "Gum-Gum Giant Axe",
  cardType: "event",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 1,
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-039",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "name", value: "Monkey.D.Luffy" }]
            },
            value: 2000,
            duration: "thisBattle"
          },
          {
            action: "draw",
            player: "self",
            amount: 1,
            condition: {
              condition: "hasCard",
              player: "self",
              zone: "leader",
              filters: [
                {
                  filter: "state",
                  value: "active"
                }
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
