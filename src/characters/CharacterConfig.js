/**
 * Single source of truth for the six cosmetic versions of Zew:
 * id, display name, exact coin price, and the four reference images
 * (public/Characters/Main Character/<folder>/<file>).
 *
 * File names are written exactly as they exist on disk (they are not all the
 * same case) because static hosts such as Vercel are case-sensitive.
 *
 * Each supplied picture (`originals`) has a background-removed copy
 * (`images`, <folder>/cutout/<view>.webp, same artwork, white backdrop removed)
 * which is what the dark collection page displays. If a cutout is missing the
 * page falls back to the original picture.
 * The characters are cosmetic only: no gameplay value is stored here.
 */
const BASE = import.meta.env.BASE_URL;
const ROOT = 'Characters/Main Character';

/** Order of the perspective controls. */
export const VIEWS = ['front', 'right', 'back', 'left'];
export const VIEW_LABELS = { front: 'FRONT', right: 'RIGHT', back: 'BACK', left: 'LEFT' };

const assetUrl = (folder, file) => `${BASE}${encodeURI(`${ROOT}/${folder}/${file}`)}`;

function def(id, name, price, folder, files, blurb) {
  const originals = {};
  const images = {};
  for (const v of VIEWS) {
    originals[v] = assetUrl(folder, files[v]);
    images[v] = assetUrl(folder, `cutout/${v}.webp`);
  }
  return Object.freeze({
    id, name, price, folder, files, blurb,
    images: Object.freeze(images),
    originals: Object.freeze(originals),
  });
}

export const CHARACTERS = Object.freeze([
  def('simple', 'Simple Zew', 0, 'Simple Zew',
    { front: 'Front.jpeg', right: 'Right.jpeg', back: 'Back.jpeg', left: 'Left.jpeg' },
    'The original Zew. Always yours.'),
  def('upgraded', 'Upgraded Zew', 10000, 'Upgraded Zew',
    { front: 'front.jpeg', right: 'right.jpeg', back: 'back.jpeg', left: 'left.jpeg' },
    'A sharper navy-black coat with fine stitching and a pocket-watch chain.'),
  def('mega', 'Mega Zew', 30000, 'Mega Zew',
    { front: 'front.jpeg', right: 'right.jpeg', back: 'back.jpeg', left: 'left.jpeg' },
    'Rich jacquard coat, black sash and a striped fringed tallit.'),
  def('ultra', 'Ultra Zew', 100000, 'Ultra Zew',
    { front: 'front.jpeg', right: 'right.jpeg', back: 'back.jpeg', left: 'left.jpeg' },
    'Gold-embroidered velvet coat, brocade vest and a golden sash.'),
  def('super', 'Super Zew', 271000, 'Super Zew',
    { front: 'front.jpeg', right: 'right.jpeg', back: 'back.jpeg', left: 'left.jpeg' },
    'Lavish gold filigree over black, a cream vest and gold-trimmed hat.'),
  def('champion', 'Champion Zew', 6000000, 'Champion Zew',
    { front: 'Front.jpeg', right: 'Right.jpeg', back: 'back.jpeg', left: 'left.jpeg' },
    'The ultimate Zew: royal navy and gold with a fringed tallit scarf.'),
]);

export const DEFAULT_CHARACTER = 'simple';

const byId = new Map(CHARACTERS.map((c) => [c.id, c]));
export const getCharacter = (id) => byId.get(id) || null;
