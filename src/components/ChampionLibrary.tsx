import { useMemo, useState } from "react";
import {
  CHAMPIONS,
  COST_FILTERS,
  championMatches,
  championName,
  iconUrl,
  type Champion,
} from "../data/champions";
import { BANDS, CLASSES, championHasTrait } from "../data/traits";
import { consumeSuppressedClick, trackDrag } from "./dragSession";
import { UnitIcon } from "./UnitIcon";

export function ChampionLibrary({
  mode,
  onMode,
  addTarget,
  onAddTarget,
  showTarget,
  blockedReason,
  onAdd,
}: {
  mode: "board" | "help";
  onMode: (mode: "board" | "help") => void;
  addTarget: "me" | "mate";
  onAddTarget: (target: "me" | "mate") => void;
  showTarget: boolean;
  blockedReason: string | null;
  onAdd: (champion: Champion) => void;
}) {
  const [query, setQuery] = useState("");
  const [classify, setClassify] = useState<"cost" | "class" | "band">("cost");
  const [cost, setCost] = useState<number | null>(null);
  const [traitId, setTraitId] = useState<string | null>(null);
  const traitOptions = classify === "class" ? CLASSES : classify === "band" ? BANDS : [];
  const visible = useMemo(
    () =>
      CHAMPIONS.filter((champion) => {
        if (!championMatches(champion, query)) return false;
        if (classify === "cost") return cost === null || champion.cost === cost;
        if (!traitId) return true;
        return championHasTrait(champion.id, traitId);
      }),
    [classify, cost, query, traitId],
  );

  return (
    <section className="library" aria-label="英雄庫">
      <div className="library-head">
        <h2>英雄庫</h2>
        <p>Set 19 · {CHAMPIONS.length}</p>
      </div>
      <div className="lib-toolbar">
        <label className="search-field">
          <span className="sr-only">搜尋</span>
          <input
            value={query}
            placeholder="搜尋，例如 阿璃"
            aria-label="搜尋"
            inputMode="search"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="segmented" role="group" aria-label="加入邊度">
          <button type="button" aria-pressed={mode === "board"} onClick={() => onMode("board")}>
            加到棋盤
          </button>
          <button type="button" aria-pressed={mode === "help"} onClick={() => onMode("help")}>
            加到幫忙順序
          </button>
        </div>
        {showTarget ? (
          <div className="segmented" role="group" aria-label="加給邊個">
            <button type="button" aria-pressed={addTarget === "me"} onClick={() => onAddTarget("me")}>
              加去我
            </button>
            <button type="button" aria-pressed={addTarget === "mate"} onClick={() => onAddTarget("mate")}>
              加去隊友
            </button>
          </div>
        ) : null}
      </div>
      <div className="segmented lib-classify" role="group" aria-label="點樣分類">
        <button
          type="button"
          aria-pressed={classify === "cost"}
          onClick={() => {
            setClassify("cost");
            setTraitId(null);
          }}
        >
          費用
        </button>
        <button
          type="button"
          aria-pressed={classify === "class"}
          onClick={() => {
            setClassify("class");
            setCost(null);
          }}
        >
          職業
        </button>
        <button
          type="button"
          aria-pressed={classify === "band"}
          onClick={() => {
            setClassify("band");
            setCost(null);
          }}
        >
          樂團
        </button>
      </div>
      {classify === "cost" ? (
        <div className="cost-row" role="group" aria-label="費用">
          <button type="button" aria-pressed={cost === null} onClick={() => setCost(null)}>
            全部
          </button>
          {COST_FILTERS.map((value) => (
            <button key={value} type="button" aria-pressed={cost === value} onClick={() => setCost(value)}>
              {value} 費
            </button>
          ))}
        </div>
      ) : (
        <div className="cost-row" role="group" aria-label={classify === "class" ? "職業" : "樂團"}>
          <button type="button" aria-pressed={traitId === null} onClick={() => setTraitId(null)}>
            全部
          </button>
          {traitOptions.map((trait) => (
            <button
              key={trait.id}
              type="button"
              aria-pressed={traitId === trait.id}
              onClick={() => setTraitId(trait.id)}
            >
              {trait.name}
            </button>
          ))}
        </div>
      )}
      {blockedReason ? <p className="library-note">{blockedReason}</p> : null}
      {visible.length === 0 ? <p className="empty-copy">搵唔到符合嘅英雄。</p> : null}
      <div className="library-grid">
        {visible.map((champion) => (
          <button
            key={champion.id}
            type="button"
            className="library-unit"
            data-cost={champion.cost}
            disabled={Boolean(blockedReason)}
            aria-label={`加入 ${championName(champion)}`}
            onPointerDown={(event) => {
              if (blockedReason) return;
              const label = championName(champion);
              trackDrag(event, () => ({
                kind: "library",
                championId: champion.id,
                label,
                icon: iconUrl(champion),
              }));
            }}
            onClick={(event) => {
              if (consumeSuppressedClick(event)) return;
              onAdd(champion);
            }}
          >
            <UnitIcon champion={champion} size={48} />
            <span>{championName(champion)}</span>
            <small>{champion.cost} 費</small>
          </button>
        ))}
      </div>
    </section>
  );
}
