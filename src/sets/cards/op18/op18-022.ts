// OP18-022, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-022",
  name: "Monkey.D.Luffy",
  cardType: "leader",
  color: [
    "green"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 5,
  attribute: "strike",
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-022",
      rarity: "L"
    },
    {
      id: "OP18-022_p1",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 3
          }
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: [
                "leader"
              ],
              count: {
                amount: 1
              },
              self: true
            }
          },
          {
            action: "freeze",
            target: { player: "self", zones: ["leader"], count: { amount: 1 }, self: true }
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
