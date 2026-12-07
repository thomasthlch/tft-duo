import { describe, expect, it } from "vitest";
import {
  LAYOUT_MODE_KEY,
  WIDE_LAYOUT_MIN_PX,
  defaultLayoutMode,
  parseLayoutMode,
  readStoredLayoutMode,
  resolveLayoutMode,
  writeStoredLayoutMode,
} from "./layoutMode";

describe("版面模式", () => {
  it("未揀過：闊畫面用一頁睇咪，窄畫面用分頁", () => {
    expect(defaultLayoutMode(WIDE_LAYOUT_MIN_PX)).toBe("onepage");
    expect(defaultLayoutMode(1440)).toBe("onepage");
    expect(defaultLayoutMode(WIDE_LAYOUT_MIN_PX - 1)).toBe("tabs");
    expect(defaultLayoutMode(390)).toBe("tabs");
    expect(WIDE_LAYOUT_MIN_PX).toBe(1100);
  });

  it("只承認分頁同埋一頁睇咪", () => {
    expect(parseLayoutMode("tabs")).toBe("tabs");
    expect(parseLayoutMode("onepage")).toBe("onepage");
    expect(parseLayoutMode(null)).toBeNull();
    expect(parseLayoutMode(undefined)).toBeNull();
    expect(parseLayoutMode("")).toBeNull();
    expect(parseLayoutMode("auto")).toBeNull();
  });

  it("手動揀過就唔跟視窗，未揀或者壞資料先跟寬度", () => {
    expect(resolveLayoutMode("tabs", 1440)).toBe("tabs");
    expect(resolveLayoutMode("onepage", 390)).toBe("onepage");
    expect(resolveLayoutMode(null, 1440)).toBe("onepage");
    expect(resolveLayoutMode(null, 390)).toBe("tabs");
    expect(resolveLayoutMode("nope", 800)).toBe("tabs");
    expect(resolveLayoutMode("nope", 1100)).toBe("onepage");
  });

  it("讀寫 localStorage，壞咗就當未揀", () => {
    const bag = new Map<string, string>();
    const storage = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => {
        bag.set(key, value);
      },
    };
    expect(readStoredLayoutMode(storage)).toBeNull();
    writeStoredLayoutMode(storage, "onepage");
    expect(bag.get(LAYOUT_MODE_KEY)).toBe("onepage");
    expect(readStoredLayoutMode(storage)).toBe("onepage");
    writeStoredLayoutMode(storage, "tabs");
    expect(readStoredLayoutMode(storage)).toBe("tabs");
    bag.set(LAYOUT_MODE_KEY, "desktop");
    expect(readStoredLayoutMode(storage)).toBeNull();
    expect(LAYOUT_MODE_KEY).toBe("tft-duo:layout-mode");
  });

  it("讀取失敗就當未揀過", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredLayoutMode(storage)).toBeNull();
  });
});
