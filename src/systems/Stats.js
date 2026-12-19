import { Save } from '../utils/helpers.js';
import { CHARACTERS } from '../characters/CharacterConfig.js';

/** Read-only player statistics for the profile popup, from the existing save data. */
export const Stats = {
  /**
   * Older saves never tracked the lifetime total. Rebuild it as the current balance plus what
   * was spent unlocking characters, which is what the player really collected so far.
   */
  migrate() {
    if (Number.isFinite(Save.data.lifetimeCoins)) return;
    const spent = CHARACTERS.filter((c) => (Save.data.unlockedCharacters || []).includes(c.id)).reduce((a, c) => a + c.price, 0);
    Save.set('lifetimeCoins', Math.max(0, Math.floor(Save.data.totalCoins || 0)) + spent);
  },
  get best() {
    return Math.max(0, Math.floor(Save.data.best || 0));
  },
  get lifetimeCoins() {
    return Math.max(0, Math.floor(Save.data.lifetimeCoins || 0));
  },
  get unlocked() {
    return CHARACTERS.filter((c) => (Save.data.unlockedCharacters || []).includes(c.id)).length;
  },
  get total() {
    return CHARACTERS.length;
  },
};

export const NAME_MAX = 16;
export const DEFAULT_NAME = 'Zewrunner Player';

/** Trim, collapse spaces, drop control characters. Returns the clean name or null if invalid. */
export function cleanName(raw) {
  const s = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > NAME_MAX) return null;
  return s;
}
