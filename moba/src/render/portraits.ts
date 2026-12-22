import { CHAMPION_BY_ID } from '../data/champions';

/** Portreler önceden üretilir: tools/portre.cjs (public/portraits). */
export function portrait(id: string): string {
  return CHAMPION_BY_ID[id] ? `./portraits/${id}.webp` : '';
}
