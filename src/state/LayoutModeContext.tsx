import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  WIDE_LAYOUT_MIN_PX,
  readStoredLayoutMode,
  writeStoredLayoutMode,
  type LayoutMode,
} from "../lib/layoutMode";

const WIDE_QUERY = `(min-width: ${WIDE_LAYOUT_MIN_PX}px)`;

interface LayoutModeValue {
  mode: LayoutMode;
  /** 用家撳過版面掣。未撳過就跟視窗寬度，拉闊縮細都會改。 */
  chosen: boolean;
  /** 視窗寬度達到一頁並排嘅斷點。建議陣容欄只喺一頁睇哂而且夠闊先出現。 */
  wide: boolean;
  choose: (mode: LayoutMode) => void;
}

const LayoutModeContext = createContext<LayoutModeValue | null>(null);

function viewportIsWide(): boolean {
  return window.matchMedia(WIDE_QUERY).matches;
}

export function LayoutModeProvider({ children }: { children: ReactNode }) {
  const [manual, setManual] = useState<LayoutMode | null>(() => readStoredLayoutMode(localStorage));
  const [wide, setWide] = useState(viewportIsWide);

  useEffect(() => {
    const media = window.matchMedia(WIDE_QUERY);
    const sync = () => setWide(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const choose = useCallback((next: LayoutMode) => {
    setManual(next);
    try {
      writeStoredLayoutMode(localStorage, next);
    } catch {
      // 私隱模式可能寫唔到。呢次開住頁面仍然跟住撳嘅選擇。
    }
  }, []);

  const value = useMemo<LayoutModeValue>(
    () => ({
      mode: manual ?? (wide ? "onepage" : "tabs"),
      chosen: manual !== null,
      wide,
      choose,
    }),
    [manual, wide, choose],
  );

  return <LayoutModeContext.Provider value={value}>{children}</LayoutModeContext.Provider>;
}

export function useLayoutMode(): LayoutModeValue {
  const value = useContext(LayoutModeContext);
  if (!value) throw new Error("useLayoutMode 必須喺 LayoutModeProvider 入面用");
  return value;
}
