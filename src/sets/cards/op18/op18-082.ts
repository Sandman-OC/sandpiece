// OP18-082, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-082",
  name: "Catarina Devon",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 5,
  power: 3000,
  counter: 2000,
  attribute: "special",
  traits: [
    "Egghead",
    "Blackbeard Pirates"
  ],
  printings: [
    {
      id: "OP18-082",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "copyPower",
            target: { player: "opponent", zones: ["leader"], count: { amount: 1 } },
            duration: "thisTurn"
          }
        ]
      },
      {
        trigger: "onKo",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "trash"
            },
            count: {
              amount: 1
            },
            self: true,
            playState: "rested",
            condition: {
              condition: "leaderTrait",
              trait: "Blackbeard Pirates",
              match: "exact"
            }
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
