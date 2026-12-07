import raw from "./traits.json";

export interface TraitInfo {
  id: string;
  name: string;
  kind: "band" | "class";
  champions: string[];
}

export const TRAITS: TraitInfo[] = raw.traits as TraitInfo[];
export const BANDS = TRAITS.filter((trait) => trait.kind === "band");
export const CLASSES = TRAITS.filter((trait) => trait.kind === "class");

const TRAITS_BY_CHAMPION = new Map<string, string[]>();
for (const trait of TRAITS) {
  for (const championId of trait.champions) {
    const list = TRAITS_BY_CHAMPION.get(championId) ?? [];
    list.push(trait.id);
    TRAITS_BY_CHAMPION.set(championId, list);
  }
}

export function championHasTrait(championId: string, traitId: string): boolean {
  return TRAITS_BY_CHAMPION.get(championId)?.includes(traitId) ?? false;
}
