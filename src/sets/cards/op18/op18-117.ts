// OP18-117, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-117",
  name: "Buster Call",
  cardType: "event",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 10,
  traits: [
    "Navy",
    "CP9"
  ],
  printings: [
    {
      id: "OP18-117",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        actions: [
          {
            action: "removeFromLife",
            player: "self",
            count: { amount: "all" },
            destination: "trash"
          },
          {
            action: "conditional",
            predicate: { condition: "leaderName", name: "Spandam" },
            whenTrue: [
              {
                action: "trashFromField",
                target: { player: "any", zones: ["character"], count: { amount: "all" } }
              },
              {
                action: "play",
                source: { player: "self", zone: ["deck", "trash"] },
                count: { amount: 5, upTo: true },
                differentNames: true,
                filters: [
                  { filter: "trait", value: "Vice Admiral", match: "exact" },
                  { filter: "cardCategory", value: "character" }
                ]
              },
              { action: "shuffleDeck", player: "self" }
            ]
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
