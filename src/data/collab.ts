import raw from "./collab.json";

export interface CollabGroup {
  id: string;
  units: string[];
}

export const COLLAB_SONA_ID = raw.sonaId;
export const COLLAB_META = {
  source: raw.source,
  crossCheck: raw.crossCheck,
  updated: raw.updated,
  patch: raw.patch,
  note: raw.note,
};

export const COLLAB_GROUPS: CollabGroup[] = raw.groups;

const BY_ID = new Map(COLLAB_GROUPS.map((group) => [group.id, group]));

export function collabGroup(id: string | null | undefined): CollabGroup | null {
  if (!id) return null;
  return BY_ID.get(id) ?? null;
}

export function isCollabId(id: string | null | undefined): id is string {
  return Boolean(id && BY_ID.has(id));
}

/** 揀中嘅棋全部都要喺組入面，先算符合。未揀就顯示全部 40 組。 */
export function filterCollabGroups(selectedIds: readonly string[]): CollabGroup[] {
  if (selectedIds.length === 0) return COLLAB_GROUPS;
  return COLLAB_GROUPS.filter((group) => selectedIds.every((id) => group.units.includes(id)));
}

export function collabPoolIds(): string[] {
  const ids = new Set<string>();
  for (const group of COLLAB_GROUPS) {
    for (const id of group.units) ids.add(id);
  }
  return [...ids];
}

export function collabLineupIds(group: CollabGroup): string[] {
  return [...group.units, COLLAB_SONA_ID];
}
