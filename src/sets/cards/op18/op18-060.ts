// OP18-060, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-060",
  name: "Saint Gunko",
  cardType: "leader",
  color: [
    "purple",
    "black"
  ],
  rarity: "L",
  setId: "OP18",
  power: 5000,
  life: 4,
  attribute: "special",
  traits: [
    "Celestial Dragons",
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-060",
      rarity: "L"
    },
    {
      id: "OP18-060_p1",
      rarity: "L"
    },
    {
      id: "OP18-060_p2",
      rarity: "L"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "whenYouPlayCharacter",
        conditions: [
          {
            condition: "triggerEventFromZone",
            zone: "trash"
          }
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1
          }
        ],
        oncePerTurn: true
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1
          }
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true
            },
            state: "active",
            condition: {
              condition: "hasCard",
              player: "self",
              zone: "character",
              filters: [
                {
                  filter: "basePower",
                  comparison: "gte",
                  value: 8000
                }
              ]
            }
          }
        ],
        optional: true,
        oncePerTurn: true
      }
    ]
  }
} satisfies NewCardDefinition;
