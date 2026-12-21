// OP18-026, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-026",
  name: "Sanji",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 2,
  power: 2000,
  counter: 2000,
  attribute: "strike",
  traits: [
    "Water Seven",
    "Straw Hat Crew"
  ],
  printings: [
    {
      id: "OP18-026",
      rarity: "R"
    }
  ],
  effects: {
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        target: {
          player: "self",
          zones: [
            "character"
          ],
          count: {
            amount: 1
          },
          filters: [
            {
              filter: "trait",
              value: "Straw Hat Crew",
              match: "exact"
            }
          ]
        },
        source: "opponentEffect",
        replacementAction: {
          action: "trashThisCard"
        }
      }
    ]
  }
} satisfies NewCardDefinition;
