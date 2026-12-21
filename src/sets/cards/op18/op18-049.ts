// OP18-049, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-049",
  name: "Mr.2.Bon.Kurei(Bentham)",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: "strike",
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-049",
      rarity: "R"
    },
    {
      id: "OP18-049_p1",
      rarity: "TR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
            source: {
              player: "self",
              zone: "deck"
            },
            revealCount: {
              amount: 1,
              upTo: true
            },
            revealFilters: [
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes"
              }
            ],
            revealDestination: "hand",
            remainderPosition: "bottom"
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1
              }
            },
            count: {
              amount: 1,
              upTo: true
            },
            donState: "rested"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
