// EB05-023, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "EB05-023",
  name: "Osome",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "Land of Wano"
  ],
  printings: [
    {
      id: "EB05-023",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 2,
            filters: [
              {
                filter: "cardCategory",
                value: "event"
              }
            ]
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 3
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
