import raw from "./comps.json";

export interface Comp {
  id: string;
  name: string;
  tier: string;
  units: string[];
}

export const COMP_META = {
  source: raw.source,
  sourceName: raw.sourceName,
  credit: raw.credit,
  snapshotAt: raw.snapshotAt,
  gameVersion: raw.gameVersion,
  season: raw.season,
  statsNote: raw.statsNote,
};

export const COMPS: Comp[] = raw.comps;

export const COMP_TIERS: string[] = [...new Set(COMPS.map((comp) => comp.tier))];
