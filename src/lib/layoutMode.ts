export const LAYOUT_MODE_KEY = "tft-duo:layout-mode";

/**
 * 同 styles.css 入面「一頁睇咪」左右並排嘅斷點一致。
 * 未手動揀過先用呢個寬度決定預設：
 * - 視窗寬度 >= 1100px：一頁睇咪
 * - 窄過 1100px：分頁
 * 拉闊或縮細會跟住改，直到用家撳過版面掣。
 * 撳過之後寫入 localStorage，重新整理同之後改視窗都維持人手選擇。
 */
export const WIDE_LAYOUT_MIN_PX = 1100;

export type LayoutMode = "tabs" | "onepage";

export function parseLayoutMode(value: string | null | undefined): LayoutMode | null {
  if (value === "tabs" || value === "onepage") return value;
  return null;
}

export function defaultLayoutMode(viewportWidth: number): LayoutMode {
  return viewportWidth >= WIDE_LAYOUT_MIN_PX ? "onepage" : "tabs";
}

export function resolveLayoutMode(
  stored: string | null | undefined,
  viewportWidth: number,
): LayoutMode {
  return parseLayoutMode(stored) ?? defaultLayoutMode(viewportWidth);
}

export function readStoredLayoutMode(storage: Pick<Storage, "getItem">): LayoutMode | null {
  try {
    return parseLayoutMode(storage.getItem(LAYOUT_MODE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredLayoutMode(storage: Pick<Storage, "setItem">, mode: LayoutMode): void {
  storage.setItem(LAYOUT_MODE_KEY, mode);
}
