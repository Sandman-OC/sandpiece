// EB05-059, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-059",
  name: "Charlotte Pudding!!",
  cardType: "event",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  traits: [
    "Big Mom Pirates"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-059",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          { action: "draw", player: "self", amount: 1 },
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: "all" },
              filters: [
                { filter: "basePower", comparison: "eq", value: 4000 },
                { filter: "trait", value: "Big Mom Pirates", match: "exact" }
              ]
            },
            restriction: "inBattle",
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          { action: "draw", player: "self", amount: 1 },
          {
            action: "play",
            source: { player: "self", zone: "hand" },
            count: { amount: 1, upTo: true },
            filters: [
              { filter: "hasTrigger", value: true },
              { filter: "power", comparison: "eq", value: 4000 },
              { filter: "cardCategory", value: "character" }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
