// The products the card pool comes from, as the official English site lists
// them (en.onepiece-cardgame.com, product listings read in December 2026).
// TCG Engines' set records leave the release date empty, so dates come from
// here. seriesId is the official card list's series number, which
// scripts/fetch-official.ts reads block icons from.

export type SetKind = 'booster' | 'extra' | 'premium' | 'starter' | 'promo' | 'other';

export interface Product {
  /** The code the official site prints, e.g. OP-01 or OP14-EB04. */
  code: string;
  name: string;
  /** English release date, YYYY-MM-DD; null for promotion cards, which have none. */
  releaseDate: string | null;
  url: string;
  seriesId?: number;
}

export interface CardSet {
  /** TCG Engines' set id, e.g. OP01. */
  id: string;
  /** The code printed on product boxes, e.g. OP-01. */
  code: string;
  name: string;
  kind: SetKind;
  /** The earliest product holding the set; null when its cards came out on different dates. */
  releaseDate: string | null;
  products: Product[];
}

const SITE = 'https://en.onepiece-cardgame.com';

function booster(n: number, title: string, releaseDate: string, page: string): CardSet {
  const code = `OP-${String(n).padStart(2, '0')}`;
  const product = { code, name: `BOOSTER PACK -${title}- [${code}]`, releaseDate, url: `${SITE}${page}`, seriesId: 569100 + n };
  return { id: code.replace('-', ''), code, name: product.name, kind: 'booster', releaseDate, products: [product] };
}

function deck(n: number, name: string, releaseDate: string, page: string): CardSet {
  const code = `ST-${String(n).padStart(2, '0')}`;
  const product = { code, name, releaseDate, url: `${SITE}${page}`, seriesId: 569000 + n };
  return { id: code.replace('-', ''), code, name, kind: 'starter', releaseDate, products: [product] };
}

function single(id: string, code: string, name: string, kind: SetKind, releaseDate: string, page: string, seriesId: number): CardSet {
  return { id, code, name, kind, releaseDate, products: [{ code, name, releaseDate, url: `${SITE}${page}`, seriesId }] };
}

const OP14_EB04: Product = {
  code: 'OP14-EB04',
  name: 'BOOSTER PACK -THE AZURE SEA’S SEVEN- [OP14-EB04]',
  releaseDate: '2026-01-16',
  url: `${SITE}/products/boosters/op14-eb04.php`,
  seriesId: 569114,
};
const OP15_EB04: Product = {
  code: 'OP15-EB04',
  name: 'BOOSTER PACK -ADVENTURE ON KAMI’S ISLAND- [OP15-EB04]',
  releaseDate: '2026-04-03',
  url: `${SITE}/products/boosters/op15-eb04.php`,
  seriesId: 569115,
};

export const SETS: readonly CardSet[] = [
  booster(1, 'ROMANCE DAWN', '2022-12-02', '/products/boosters/op01.php'),
  booster(2, 'PARAMOUNT WAR', '2023-03-10', '/products/boosters/op02.php'),
  booster(3, 'PILLARS OF STRENGTH', '2023-06-30', '/products/boosters/op03.php'),
  booster(4, 'KINGDOMS OF INTRIGUE', '2023-09-22', '/products/boosters/op04.php'),
  booster(5, 'Awakening of the New Era', '2023-12-08', '/products/boosters/op05/'),
  booster(6, 'WINGS OF THE CAPTAIN', '2024-03-15', '/products/boosters/op06.php'),
  booster(7, '500 YEARS IN THE FUTURE', '2024-06-28', '/products/boosters/op07.php'),
  booster(8, 'TWO LEGENDS', '2024-09-13', '/products/boosters/op08.php'),
  booster(9, 'EMPERORS IN THE NEW WORLD', '2024-12-13', '/products/boosters/op09/'),
  booster(10, 'ROYAL BLOOD', '2025-03-21', '/products/boosters/op10.php'),
  booster(11, 'A FIST OF DIVINE SPEED', '2025-06-06', '/products/boosters/op11.php'),
  booster(12, 'LEGACY OF THE MASTER', '2025-08-22', '/products/boosters/op12.php'),
  booster(13, 'CARRYING ON HIS WILL', '2025-11-07', '/products/boosters/op13/'),
  { ...booster(14, 'THE AZURE SEA’S SEVEN', '2026-01-16', ''), name: OP14_EB04.name, products: [OP14_EB04] },
  { ...booster(15, 'ADVENTURE ON KAMI’S ISLAND', '2026-04-03', ''), name: OP15_EB04.name, products: [OP15_EB04] },
  booster(16, 'THE TIME OF BATTLE', '2026-06-12', '/products/op16.html'),
  booster(17, 'THE WORLD’S STRONGEST WARRIORS', '2026-08-28', '/products/boosters/op17/'),
  booster(18, 'THE DOMINANCE OF GOD', '2026-11-20', '/products/op18.html'),
  single('EB01', 'EB-01', 'EXTRA BOOSTER -MEMORIAL COLLECTION- [EB-01]', 'extra', '2024-05-03', '/products/boosters/eb01.php', 569201),
  single('EB02', 'EB-02', 'EXTRA BOOSTER -Anime 25th Collection- [EB-02]', 'extra', '2025-05-09', '/products/boosters/eb02.php', 569202),
  single('EB03', 'EB-03', 'EXTRA BOOSTER -ONE PIECE HEROINES EDITION- [EB-03]', 'extra', '2026-02-20', '/products/boosters/eb03.php', 569203),
  single('EB05', 'EB-05', 'EXTRA BOOSTER -ONE PIECE HEROINES EDITION vol.2- [EB-05]', 'extra', '2026-10-30', '/products/eb05.html', 569205),
  {
    // EB-04 has no product of its own: its cards come inside OP-14 and OP-15.
    id: 'EB04',
    code: 'EB-04',
    name: 'EB-04 cards in OP14-EB04 and OP15-EB04',
    kind: 'extra',
    releaseDate: OP14_EB04.releaseDate,
    products: [OP14_EB04, OP15_EB04],
  },
  single('PRB01', 'PRB-01', 'PREMIUM BOOSTER -ONE PIECE CARD THE BEST- [PRB-01]', 'premium', '2024-11-08', '/products/boosters/prb01.php', 569301),
  single('PRB02', 'PRB-02', 'PREMIUM BOOSTER -ONE PIECE CARD THE BEST vol.2- [PRB-02]', 'premium', '2025-10-03', '/products/boosters/prb02.php', 569302),
  deck(1, 'STARTER DECK -Straw Hat Crew- [ST-01]', '2022-12-02', '/products/decks/st01-04.php'),
  deck(2, 'STARTER DECK -Worst Generation- [ST-02]', '2022-12-02', '/products/decks/st01-04.php'),
  deck(3, 'STARTER DECK -The Seven Warlords of the Sea- [ST-03]', '2022-12-02', '/products/decks/st01-04.php'),
  deck(4, 'STARTER DECK -Animal Kingdom Pirates- [ST-04]', '2022-12-02', '/products/decks/st01-04.php'),
  deck(5, 'STARTER DECK ONE PIECE FILM edition [ST-05]', '2023-02-03', '/products/decks/st05.php'),
  deck(6, 'STARTER DECK -Absolute Justice- [ST-06]', '2023-03-10', '/products/decks/st06.php'),
  deck(7, 'STARTER DECK -Big Mom Pirates- [ST-07]', '2023-06-30', '/products/decks/st07.php'),
  deck(8, 'STARTER DECK -Monkey D. Luffy- [ST-08]', '2023-08-11', '/products/decks/st08.php'),
  deck(9, 'STARTER DECK -Yamato- [ST-09]', '2023-08-11', '/products/decks/st09.php'),
  deck(10, 'ULTRA DECK -The Three Captains- [ST-10]', '2023-11-10', '/products/decks/st10.php'),
  deck(11, 'STARTER DECK -Uta- [ST-11]', '2024-02-02', '/products/decks/st11.php'),
  deck(12, 'STARTER DECK -Zoro and Sanji- [ST-12]', '2024-03-15', '/products/decks/st12.php'),
  deck(13, 'ULTRA DECK -The Three Brothers- [ST-13]', '2024-04-19', '/products/decks/st13.php'),
  deck(14, 'STARTER DECK -3D2Y- [ST-14]', '2024-08-16', '/products/decks/st14.php'),
  deck(15, 'STARTER DECK -Red Edward.Newgate- [ST-15]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(16, 'STARTER DECK -Green Uta- [ST-16]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(17, 'STARTER DECK -Blue Donquixote Doflamingo- [ST-17]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(18, 'STARTER DECK -Purple Monkey.D.Luffy- [ST-18]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(19, 'STARTER DECK -Black Smoker- [ST-19]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(20, 'STARTER DECK -Yellow Charlotte Katakuri- [ST-20]', '2024-10-25', '/products/decks/st15-20.php'),
  deck(21, 'STARTER DECK EX -GEAR5- [ST-21]', '2025-03-14', '/products/decks/st21.php'),
  deck(22, 'STARTER DECK -Ace & Newgate- [ST-22]', '2025-09-05', '/products/decks/st22.php'),
  deck(23, 'STARTER DECK -RED Shanks- [ST-23]', '2025-06-06', '/products/decks/st23.php'),
  deck(24, 'STARTER DECK -GREEN Jewelry Bonney- [ST-24]', '2025-06-06', '/products/decks/st24.php'),
  deck(25, 'STARTER DECK -BLUE Buggy- [ST-25]', '2025-06-06', '/products/decks/st25.php'),
  deck(26, 'STARTER DECK -PURPLE/BLACK Monkey.D.Luffy- [ST-26]', '2025-06-06', '/products/decks/st26.php'),
  deck(27, 'STARTER DECK -BLACK Marshall.D.Teach- [ST-27]', '2025-06-06', '/products/decks/st27.php'),
  deck(28, 'STARTER DECK -GREEN/YELLOW Yamato- [ST-28]', '2025-06-06', '/products/decks/st28.php'),
  deck(29, 'STARTER DECK -Egghead- [ST-29]', '2026-01-16', '/products/decks/st29.php'),
  deck(30, 'STARTER DECK EX -Luffy & Ace- [ST-30]', '2026-06-12', '/products/st30.html'),
  deck(31, 'STARTER DECK -RED Monkey.D.Luffy- [ST-31]', '2026-07-31', '/products/st31.html'),
  deck(32, 'STARTER DECK -GREEN Roronoa Zoro- [ST-32]', '2026-07-31', '/products/st32.html'),
  deck(33, 'STARTER DECK -BLUE Kuzan- [ST-33]', '2026-07-31', '/products/st33.html'),
  deck(34, 'STARTER DECK -PURPLE Charlotte Katakuri- [ST-34]', '2026-07-31', '/products/st34.html'),
  deck(35, 'STARTER DECK -RED/BLACK Sabo- [ST-35]', '2026-07-31', '/products/st35.html'),
  deck(36, 'STARTER DECK -YELLOW Eustass"Captain"Kid- [ST-36]', '2026-07-31', '/products/st36.html'),
  deck(37, 'STARTER DECK -The Desert Princess and the Pirates- [ST-37]', '2026-12-18', '/products/st37.html'),
  deck(38, 'STARTER DECK -Baroque Works- [ST-38]', '2026-12-18', '/products/st38.html'),
  {
    // Promotion cards come out one by one, at events and in other products.
    id: 'P',
    code: 'P',
    name: 'Promotion cards',
    kind: 'promo',
    releaseDate: null,
    products: [{ code: 'P', name: 'Promotion card', releaseDate: null, url: `${SITE}/cardlist/?series=569901`, seriesId: 569901 }],
  },
  { id: 'DON', code: 'DON', name: 'DON!! card', kind: 'other', releaseDate: null, products: [] },
  // A Leader TCG Engines models for one tournament event; not sold in a product.
  { id: 'EVENT', code: 'EVENT', name: 'Event Leader', kind: 'other', releaseDate: null, products: [] },
];

/** Series the official card list has beyond the sets above: cards from other products. */
export const OTHER_PRODUCT_SERIES = 569801;

export function setById(id: string): CardSet | undefined {
  return SETS.find((s) => s.id === id);
}

/**
 * The sets with a release date, oldest first. The app shows sets by code and
 * keeps their dates only to order them: the card browser's Released filter
 * offers this order. Sets out on the same day keep their order in SETS, so a
 * booster comes before the decks and extra cards released with it.
 */
export const SETS_BY_RELEASE: readonly CardSet[] = SETS.filter((s) => s.releaseDate !== null).sort((a, b) =>
  a.releaseDate!.localeCompare(b.releaseDate!),
);

const releaseRanks = new Map(SETS_BY_RELEASE.map((s, i) => [s.id, i]));

/** A set's place in SETS_BY_RELEASE, or -1 for promotion cards and others with no release date. */
export function releaseRank(setId: string): number {
  return releaseRanks.get(setId) ?? -1;
}
