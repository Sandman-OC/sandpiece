// EB05-049, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-049",
  name: "Special Hollow",
  cardType: "event",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: [
    "Thriller Bark Pirates"
  ],
  printings: [
    {
      id: "EB05-049",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "koCharacter",
            amount: 1,
            filters: [{ filter: "trait", value: "Thriller Bark Pirates", match: "exact" }]
          }
        ],
        actions: [
          {
            action: "modifyCost",
            target: { player: "opponent", zones: ["character"], count: { amount: 1, upTo: true } },
            value: -3,
            duration: "thisTurn"
          }
        ],
        optional: true
      },
      {
        trigger: "counter",
        costs: [
          {
            cost: "koCharacter",
            amount: 1,
            filters: [{ filter: "trait", value: "Thriller Bark Pirates", match: "exact" }]
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["leader", "character"], count: { amount: 1, upTo: true } },
            value: 4000,
            duration: "thisBattle"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
