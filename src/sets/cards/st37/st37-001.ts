// ST37-001, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST37-001",
  name: "Monkey.D.Luffy",
  cardType: "leader",
  color: [
    "red",
    "blue"
  ],
  rarity: "L",
  setId: "ST37",
  power: 5000,
  life: 3,
  attribute: "strike",
  traits: [
    "Alabasta",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "ST37-001",
      rarity: "L"
    },
    {
      id: "ST37-001_p1",
      rarity: "L"
    }
  ],
  effects: {
    deckBuildingRules: [
      {
        rule: "cannotInclude",
        filters: [
          {
            filter: "trait",
            value: "Alabasta",
            match: "exact",
            negate: true
          }
        ]
      }
    ],
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2
          },
          {
            action: "delayed",
            timing: "endOfThisTurn",
            actions: [
              {
                action: "trashFromHandUntil",
                player: "self",
                handSize: 7
              }
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
