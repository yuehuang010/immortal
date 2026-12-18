import { COMPANY_TYPES, UNITS } from '../sim/data';
import { renamed } from '../sim/level';
import type { CompanyDesign, SoldierType } from '../sim/types';

/** Designs kept before three soldiers changed their names are under OLD_KEY. */
const KEY = 'immortal.designs.v2', OLD_KEY = 'immortal.designs.v1';
export const DEFAULTS: CompanyDesign[] = [
  { name: 'Levy', front: 'footman', support: [null, null] },
  { name: 'Bowguard', front: 'footman', support: ['archer', 'archer'] },
  { name: 'Spearwall', front: 'spearman', support: ['archer', 'archer'] },
  { name: 'Ironclad', front: 'shieldbearer', support: ['archer', 'priest'] },
  { name: 'Outriders', front: 'lancer', support: [null, null] },
  { name: 'Emberguard', front: 'shieldbearer', support: ['mage', 'priest'] },
];
const valid = (d: CompanyDesign) =>
  !!d && typeof d.name === 'string' && UNITS[d.front]?.role === 'front' && Array.isArray(d.support) && d.support.length === 2 &&
  d.support.every((s) => s === null || COMPANY_TYPES.includes(s));

/** This one was once called as the elite footmen are. */
const clear = (list: CompanyDesign[]) => { for (const d of list) if (d.name === 'Vanguard' && d.front === 'footman') d.name = 'Bowguard'; return list; };
export function loadDesigns(): CompanyDesign[] {
  try {
    let list = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!list) { list = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null'); renamed(list); }
    if (Array.isArray(list) && list.length && list.every(valid)) return clear(list);
  } catch { /* storage unavailable or corrupt: use defaults */ }
  return structuredClone(DEFAULTS);
}
export function saveDesigns(list: CompanyDesign[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
}

/** The player's company designs, kept in this browser for every match and campaign. */
export class DesignBook {
  designs = loadDesigns();
  storeDesign(d: CompanyDesign, index: number | null): void {
    if (index === null) this.designs.push(d); else this.designs[index] = d;
    saveDesigns(this.designs);
  }
  removeDesign(i: number): void {
    if (this.designs.length > 1) { this.designs.splice(i, 1); saveDesigns(this.designs); }
  }
}

export type SupportSlot = 0 | 1;
/** Where a dragged unit would land. The front line is one target: its four soldiers always match. */
export type Target = { kind: 'front' } | { kind: 'support'; slot: SupportSlot } | { kind: 'out' };

const isFront = (t: SoldierType) => UNITS[t].role === 'front';

/** The design after dropping `type` on `target`; null if it cannot go there. */
export function place(d: CompanyDesign, type: SoldierType, target: Target, from: SupportSlot | null = null): CompanyDesign | null {
  const next = structuredClone(d);
  if (target.kind === 'out') {
    if (from === null) return null;
    next.support[from] = null;
    return next;
  }
  if (target.kind === 'front') {
    if (!isFront(type)) return null;
    next.front = type;
    // Dragged forward from a support post, it changes places with the line.
    if (from !== null) next.support[from] = d.front;
    return next;
  }
  // Dragging one support post onto the other swaps them.
  if (from !== null) next.support[from] = d.support[target.slot];
  next.support[target.slot] = type;
  return next;
}
