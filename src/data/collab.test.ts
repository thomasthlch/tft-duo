import { describe, expect, it } from "vitest";
import { CHAMPION_BY_ID } from "./champions";
import {
  COLLAB_GROUPS,
  COLLAB_SONA_ID,
  collabLineupIds,
  filterCollabGroups,
} from "./collab";
import { BANDS, CLASSES, TRAITS } from "./traits";

describe("今場合作", () => {
  it("剛好 40 組，每組 5 至 6 隻，索娜唔喺組入面", () => {
    expect(COLLAB_GROUPS).toHaveLength(40);
    for (const group of COLLAB_GROUPS) {
      expect(group.units.length === 5 || group.units.length === 6).toBe(true);
      expect(group.units).not.toContain(COLLAB_SONA_ID);
      for (const id of group.units) expect(CHAMPION_BY_ID.has(id)).toBe(true);
    }
    expect(CHAMPION_BY_ID.has(COLLAB_SONA_ID)).toBe(true);
  });

  it("撳中見到嘅棋會收窄組合，套用時先加索娜", () => {
    const narrowed = filterCollabGroups(["DA_Taric19", "DA_Ezreal19"]);
    expect(narrowed.map((group) => group.id)).toEqual(["1"]);
    expect(filterCollabGroups(["DA_Taric19", COLLAB_SONA_ID])).toEqual([]);
    expect(collabLineupIds(narrowed[0])).toEqual([...narrowed[0].units, COLLAB_SONA_ID]);
  });
});

describe("職業同樂團", () => {
  it("用 Data Dragon 官方名，而且每位英雄都對得到", () => {
    expect(BANDS.length).toBeGreaterThan(0);
    expect(CLASSES.some((trait) => trait.name === "合作")).toBe(true);
    expect(BANDS.some((trait) => trait.name === "K/DA")).toBe(true);
    for (const trait of TRAITS) {
      expect(trait.name.length).toBeGreaterThan(0);
      for (const id of trait.champions) expect(CHAMPION_BY_ID.has(id)).toBe(true);
    }
  });
});
