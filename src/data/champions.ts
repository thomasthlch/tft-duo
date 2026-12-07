import raw from "./set19-champions.json";

export interface Champion {
  id: string;
  nameZh: string;
  nameEn: string;
  cost: number;
  variant: string | null;
  icon: string;
}

export const SET_META = {
  setId: raw.setId,
  setName: raw.setName,
  ddragonVersion: raw.ddragonVersion,
  locale: raw.locale,
  localeNote: raw.localeNote,
  source: raw.source,
  iconBase: raw.iconBase,
};

export const CHAMPIONS: Champion[] = raw.champions;

export const CHAMPION_BY_ID: ReadonlyMap<string, Champion> = new Map(
  CHAMPIONS.map((champion) => [champion.id, champion]),
);

export const COST_FILTERS: number[] = [...new Set(CHAMPIONS.map((champion) => champion.cost))].sort(
  (a, b) => a - b,
);

export function iconUrl(champion: Champion): string {
  return `${SET_META.iconBase}${champion.icon}`;
}

export function championName(champion: Champion): string {
  return champion.variant ? `${champion.nameZh}（${champion.variant}）` : champion.nameZh;
}

export function championMatches(champion: Champion, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [champion.nameZh, champion.nameEn, champion.variant ?? "", champion.id, championName(champion)]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}
