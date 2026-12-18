// Soldiers and companies in words, wherever they are listed.
import { listed, tr } from '../i18n';
import { icon } from '../render/icons';
import { missing } from '../sim/commands';
import { BUILDINGS, FRONT_COUNT, UNITS } from '../sim/data';
import type { Company, CompanyDesign, Settlement, SoldierType } from '../sim/types';

export const PLURAL: Partial<Record<SoldierType, string>> = { footman: 'Footmen', spearman: 'Spearmen', shieldbearer: 'Shieldbearers', lancer: 'Lancers', archer: 'Archers', mage: 'Mages', priest: 'Priests', assassin: 'Assassins',
  vanguard: 'Vanguards', halberdier: 'Halberdiers', ironguard: 'Ironguard', knight: 'Knights', sentinel: 'Sentinels', embermage: 'Embermages', archbishop: 'Archbishops', nightblade: 'Nightblades' };

/** "4 Footmen" reads "步兵×4" in Chinese, so the number and the name are put together as one text. */
const several = (n: number, t: SoldierType) => tr`${n}× ${tr(n > 1 ? PLURAL[t] ?? UNITS[t].label : UNITS[t].label)}`.replace('× ', ' ');
/** Who is in a company: "4 Footmen, 2 Archers". */
export function describe(d: CompanyDesign, kind: Company['kind']): string {
  if (kind !== 'army') return tr(UNITS[d.front].label);
  const count = new Map<SoldierType, number>([[d.front, FRONT_COUNT]]);
  for (const t of d.support) if (t) count.set(t, (count.get(t) ?? 0) + 1);
  return listed([...count].map(([t, n]) => several(n, t)));
}

/** The company's picture: its front line, with the first soldier who supports it looking over their shoulder. */
export function faces(d: CompanyDesign): string {
  const second = d.support.find((t) => t && t !== d.front);
  return `<span class="faces">${second ? icon(second) : ''}${icon(d.front)}</span>`;
}

/** Why a company cannot be mustered, without the name of the town whose panel already says it. */
export function needing(d: CompanyDesign, why: string, s: Settlement): string {
  const short = missing(d, s);
  return short.length && why === tr`Needs a ${short.map((b) => tr(BUILDINGS[b].label)).join(tr(' and a '))} in ${tr(s.name)}` ? tr`Needs a ${short.map((b) => tr(BUILDINGS[b].label)).join(tr(' and a '))}` : why;
}
