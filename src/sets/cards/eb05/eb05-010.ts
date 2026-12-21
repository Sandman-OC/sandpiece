// EB05-010, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-010",
  name: "Nico Robin",
  cardType: "leader",
  color: [
    "green",
    "yellow"
  ],
  rarity: "L",
  setId: "EB05",
  power: 5000,
  life: 4,
  attribute: "wisdom",
  traits: [
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "EB05-010",
      rarity: "L"
    },
    {
      id: "EB05-010_p1",
      rarity: "L"
    },
    {
      id: "EB05-010_p2",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        // The printed trigger also leaves out Characters with [Blocker]. The
        // engine's filters cannot express "without a keyword", so this one
        // also fires for a K.O.'d Wisdom Character that has [Blocker].
        trigger: "whenCharacterKod",
        eventFilter: {
          player: "self",
          filters: [
            { filter: "cardCategory", value: "character" },
            { filter: "attribute", value: "wisdom" }
          ]
        },
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: [
                "deck"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            position: "top"
          }
        ],
        oncePerTurn: true
      },
      {
        trigger: "activateMain",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [
                { filter: "attribute", value: "wisdom" },
                { filter: "power", comparison: "lte", value: 6000 }
              ]
            }
          }
        ],
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
