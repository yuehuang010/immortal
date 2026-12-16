import { type Level, LevelError, packLevel, readLevel } from '../sim/level';

// Where levels live. Those built into the game are files in src/world/levels. Those made or changed in the editor are kept in this
// browser, where one with the same id stands in for the built-in one until it is deleted.
const files = import.meta.glob<string>('../world/levels/*.json', { eager: true, query: '?raw', import: 'default' });
const KEY = 'immortal.level.v1.';

export interface Entry { id: string; level: Level | null; /** Why it cannot be read. */ problem: string | null; /** Kept in this browser. */ mine: boolean; builtIn: boolean }

const open = (id: string, json: string): Pick<Entry, 'id' | 'level' | 'problem'> => {
  try { const level = readLevel(json); return level.id === id ? { id, level, problem: null } : { id, level: { ...level, id }, problem: null }; } catch (e) {
    if (!(e instanceof LevelError)) throw e;
    return { id, level: null, problem: e.message };
  }
};
const shipped = Object.entries(files).map(([path, json]) => open(path.slice(path.lastIndexOf('/') + 1, -'.json'.length), json));

function mine(): Pick<Entry, 'id' | 'level' | 'problem'>[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(KEY)).map((k) => open(k.slice(KEY.length), localStorage.getItem(k)!));
  } catch { return []; /* storage unavailable: only the built-in ones */ }
}

/** Every level there is, by name. */
export function levels(): Entry[] {
  const kept = mine(), ids = new Set(kept.map((e) => e.id));
  return [
    ...kept.map((e) => ({ ...e, mine: true, builtIn: shipped.some((s) => s.id === e.id) })),
    ...shipped.filter((e) => !ids.has(e.id)).map((e) => ({ ...e, level: e.level && structuredClone(e.level), mine: false, builtIn: true })),
  ].sort((a, b) => (a.level?.name ?? a.id).localeCompare(b.level?.name ?? b.id));
}

/** The level fought over in a region, or null if it has none and is generated. One kept in this browser comes before a built-in one. */
export function levelFor(region: string): Level | null {
  const list = levels().filter((e) => e.level?.region === region);
  return (list.find((e) => e.mine) ?? list[0])?.level ?? null;
}

/** Returns why it could not be kept, or null. */
export function keepLevel(l: Level): string | null {
  try { localStorage.setItem(KEY + l.id, packLevel(l)); return null; } catch (e) {
    return (e as Error).name === 'QuotaExceededError' ? 'This browser has no room left. Save the level to a file, then delete some saves or levels.' : 'This browser will not keep levels for this page. Save the level to a file instead.';
  }
}
export function dropLevel(id: string): void { try { localStorage.removeItem(KEY + id); } catch { /* storage unavailable */ } }
