// EB05-060, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-060",
  name: "Take Care of Lilith!!!",
  cardType: "event",
  color: [
    "yellow"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: [
    "Egghead",
    "Scientist"
  ],
  printings: [
    {
      id: "EB05-060",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "trashCharacter",
            amount: 1,
            filters: [
              {
                filter: "trait",
                value: "Egghead",
                match: "exact"
              },
              { filter: "cost", comparison: "gte", value: 5 }
            ]
          }
        ],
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
        optional: true
      },
      {
        trigger: "counter",
        costs: [
          {
            cost: "turnLifeFaceUp",
            count: 1,
            faceUp: true
          }
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              }
            },
            value: 4000,
            duration: "thisBattle"
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
