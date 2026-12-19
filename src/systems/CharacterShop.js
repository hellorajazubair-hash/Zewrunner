import { CHARACTERS, DEFAULT_CHARACTER, getCharacter } from '../characters/CharacterConfig.js';
import { Save } from '../utils/helpers.js';

/**
 * Character ownership, purchasing and equipping.
 *
 * - The coin balance is the game's existing `Save.data.totalCoins`; there is no
 *   second currency and nothing is cached here.
 * - Ownership / selection live in the same save object (`unlockedCharacters`,
 *   `equippedCharacter`) so they persist exactly like best score and coins.
 * - Saved data is sanitised on load: unknown ids are dropped, Simple Zew is
 *   always owned and an equipped id that is not owned falls back to Simple Zew.
 */
export class CharacterShop {
  constructor() {
    this.sanitize();
  }

  /** Repair missing / invalid saved shop data without touching anything else. */
  sanitize() {
    const d = Save.data;
    const raw = Array.isArray(d.unlockedCharacters) ? d.unlockedCharacters : [];
    const owned = new Set([DEFAULT_CHARACTER]);
    for (const id of raw) if (typeof id === 'string' && getCharacter(id)) owned.add(id);
    const list = CHARACTERS.map((c) => c.id).filter((id) => owned.has(id));
    const eq = getCharacter(d.equippedCharacter) && owned.has(d.equippedCharacter) ? d.equippedCharacter : DEFAULT_CHARACTER;
    const changed =
      !Array.isArray(d.unlockedCharacters) || list.length !== d.unlockedCharacters.length || eq !== d.equippedCharacter;
    d.unlockedCharacters = list;
    d.equippedCharacter = eq;
    if (changed) Save.save();
  }

  get coins() {
    return Math.max(0, Math.floor(Save.data.totalCoins || 0));
  }
  get equippedId() {
    return Save.data.equippedCharacter;
  }

  isUnlocked(id) {
    return Save.data.unlockedCharacters.includes(id);
  }
  isEquipped(id) {
    return this.equippedId === id;
  }

  /** 'equipped' | 'unlocked' | 'locked' */
  stateOf(id) {
    if (this.isEquipped(id)) return 'equipped';
    return this.isUnlocked(id) ? 'unlocked' : 'locked';
  }

  canAfford(id) {
    const c = getCharacter(id);
    return !!c && this.coins >= c.price;
  }

  /**
   * Buy a character. Synchronous, so rapid clicks can never deduct twice:
   * once the character is owned every further call returns { ok:false, reason:'owned' }.
   * @returns {{ok:boolean, reason?:'unknown'|'owned'|'poor', price?:number, needed?:number, coins?:number}}
   */
  purchase(id) {
    const c = getCharacter(id);
    if (!c) return { ok: false, reason: 'unknown' };
    if (this.isUnlocked(id)) return { ok: false, reason: 'owned' };
    const coins = this.coins;
    if (coins < c.price) return { ok: false, reason: 'poor', price: c.price, needed: c.price - coins, coins };
    Save.data.totalCoins = coins - c.price;
    Save.data.unlockedCharacters = CHARACTERS.map((x) => x.id).filter((x) => x === id || this.isUnlocked(x));
    Save.save();
    return { ok: true, price: c.price, coins: Save.data.totalCoins };
  }

  /** Equip an owned character (only one is equipped at a time). */
  equip(id) {
    if (!getCharacter(id) || !this.isUnlocked(id)) return false;
    Save.set('equippedCharacter', id);
    return true;
  }
}
