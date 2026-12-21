// EB05-050, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-050",
  name: "Atlas",
  cardType: "character",
  color: [
    "yellow"
  ],
  rarity: "R",
  setId: "EB05",
  cost: 1,
  power: 2000,
  counter: 1000,
  attribute: "wisdom",
  traits: [
    "Egghead",
    "Scientist"
  ],
  hasTrigger: true,
  printings: [
    {
      id: "EB05-050",
      rarity: "R"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 4,
            source: {
              player: "self",
              zone: "deck"
            },
            revealCount: {
              amount: 1,
              upTo: true
            },
            revealFilters: [{ filter: "attribute", value: "wisdom" }],
            revealDestination: "hand",
            remainderPosition: "bottom"
          }
        ]
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "activateEffect",
            effectTrigger: "onPlay"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
