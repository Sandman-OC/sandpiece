// EB05-061, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-061",
  name: "Nami",
  cardType: "character",
  color: [
    "red"
  ],
  rarity: "SEC",
  setId: "EB05",
  cost: 3,
  power: 4000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "EB05-061",
      rarity: "SEC"
    },
    {
      id: "EB05-061_p1",
      rarity: "SEC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "play",
            source: { player: "self", zone: "hand" },
            count: { amount: 1, upTo: true },
            filters: [
              { filter: "cost", comparison: "lte", value: 2 },
              { filter: "color", value: "red" },
              { filter: "cardCategory", value: "character" }
            ]
          }
        ]
      }
    ],
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        eventFilter: { causedBy: "opponent" },
        target: {
          player: "self",
          zones: ["character"],
          count: { amount: 1 },
          filters: [{ filter: "basePower", comparison: "lte", value: 6000 }]
        },
        replacementAction: {
          action: "removeFromLife",
          player: "self",
          count: { amount: 1 },
          destination: "hand",
          position: "top"
        },
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
