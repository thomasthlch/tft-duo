import type { UnitRef } from "./room";

const SOLO_KEY = "tft-duo:solo:v1";
const DIRTY_KEY = "tft-duo:solo-dirty";
const CLIENT_KEY = "tft-duo:client";
const EDIT_MATE_KEY = "tft-duo:edit-mate";

export interface SoloState {
  board: UnitRef[];
  helpOrder: UnitRef[];
  mateBoard: UnitRef[];
  mateHelpOrder: UnitRef[];
}

export const EMPTY_SOLO: SoloState = {
  board: [],
  helpOrder: [],
  mateBoard: [],
  mateHelpOrder: [],
};

function sanitize(value: unknown): UnitRef[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.iid !== "string" || typeof record.championId !== "string") return [];
    return [{ iid: record.iid, championId: record.championId }];
  });
}

export function loadSolo(): SoloState {
  try {
    const raw = localStorage.getItem(SOLO_KEY);
    if (!raw) return { ...EMPTY_SOLO };
    const parsed = JSON.parse(raw) as Partial<SoloState>;
    return {
      board: sanitize(parsed.board),
      helpOrder: sanitize(parsed.helpOrder),
      mateBoard: sanitize(parsed.mateBoard),
      mateHelpOrder: sanitize(parsed.mateHelpOrder),
    };
  } catch {
    return { ...EMPTY_SOLO };
  }
}

export function saveSolo(state: SoloState): void {
  localStorage.setItem(SOLO_KEY, JSON.stringify(state));
}

export function isSoloDirty(): boolean {
  return localStorage.getItem(DIRTY_KEY) === "1";
}

export function setSoloDirty(dirty: boolean): void {
  if (dirty) localStorage.setItem(DIRTY_KEY, "1");
  else localStorage.removeItem(DIRTY_KEY);
}

export function getClientId(): string {
  const existing = localStorage.getItem(CLIENT_KEY);
  if (existing && existing.length >= 8 && existing.length <= 80) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(CLIENT_KEY, created);
  return created;
}

export function loadEditForTeammate(): boolean {
  return localStorage.getItem(EDIT_MATE_KEY) === "1";
}

export function saveEditForTeammate(enabled: boolean): void {
  localStorage.setItem(EDIT_MATE_KEY, enabled ? "1" : "0");
}

export function newIid(): string {
  return crypto.randomUUID();
}
