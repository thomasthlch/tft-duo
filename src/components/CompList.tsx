import { useMemo, useState } from "react";
import { CHAMPION_BY_ID, championMatches, championName } from "../data/champions";
import { COMP_META, COMP_TIERS, COMPS } from "../data/comps";
import { LineupApply } from "./LineupApply";
import { UnitIcon } from "./UnitIcon";

export function snapshotWhen(): string {
  return Number.isNaN(Date.parse(COMP_META.snapshotAt))
    ? COMP_META.snapshotAt
    : new Date(COMP_META.snapshotAt).toLocaleString("zh-HK", { hour12: false });
}

export function CompList({ compact = false }: { compact?: boolean }) {
  const [tier, setTier] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim();
    return COMPS.filter((comp) => {
      if (tier && comp.tier !== tier) return false;
      if (!needle) return true;
      if (comp.name.toLowerCase().includes(needle.toLowerCase())) return true;
      return comp.units.some((id) => {
        const champion = CHAMPION_BY_ID.get(id);
        return champion ? championMatches(champion, needle) : id.toLowerCase().includes(needle.toLowerCase());
      });
    });
  }, [query, tier]);

  return (
    <div className={`comps-browser ${compact ? "is-compact" : ""}`}>
      <label className="search-field">
        <span>搜尋陣容或英雄</span>
        <input
          value={query}
          placeholder="例如 阿璃、吉茵珂絲"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="cost-row" role="group" aria-label="等級">
        <button type="button" aria-pressed={tier === null} onClick={() => setTier(null)}>
          全部
        </button>
        {COMP_TIERS.map((item) => (
          <button key={item} type="button" aria-pressed={tier === item} onClick={() => setTier(item)}>
            {item}
          </button>
        ))}
      </div>
      {visible.length === 0 ? <p className="empty-copy">冇符合嘅陣容。</p> : null}
      <div className="comp-list">
        {visible.map((comp) => (
          <article key={comp.id} className="comp-card">
            <header>
              <span className={`tier tier-${comp.tier}`}>{comp.tier}</span>
              <h3>{comp.name}</h3>
            </header>
            <LineupApply championIds={comp.units} teamName={comp.name} />
            <div className="comp-units">
              {comp.units.map((id, index) => {
                const champion = CHAMPION_BY_ID.get(id);
                const label = champion ? championName(champion) : id;
                return (
                  <div
                    key={`${comp.id}-${index}-${id}`}
                    className="comp-unit"
                    data-cost={champion?.cost ?? 0}
                    title={label}
                  >
                    <UnitIcon champion={champion} size={compact ? 32 : 48} />
                    {compact ? null : <span>{label}</span>}
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
