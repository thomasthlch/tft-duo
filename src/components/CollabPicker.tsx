import { useMemo, useState } from "react";
import { CHAMPION_BY_ID, championName } from "../data/champions";
import {
  COLLAB_META,
  collabGroup,
  collabLineupIds,
  collabPoolIds,
  filterCollabGroups,
} from "../data/collab";
import { useCompanion } from "../state/CompanionContext";
import { LineupApply } from "./LineupApply";
import { UnitIcon } from "./UnitIcon";

const POOL = collabPoolIds()
  .map((id) => CHAMPION_BY_ID.get(id))
  .filter((champion) => champion !== undefined)
  .sort((a, b) => a.cost - b.cost || a.nameZh.localeCompare(b.nameZh, "zh-Hant"));

export function CollabPicker() {
  const app = useCompanion();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const matches = useMemo(() => filterCollabGroups(picked), [picked]);
  const chosen = collabGroup(app.collabId);
  const sona = CHAMPION_BY_ID.get("DA_Sona19");

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <section className="collab-picker" aria-label="今場合作">
      <button type="button" className="fold-summary" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>今場合作</span>
        <span className="fold-note">
          {chosen ? `已揀第 ${chosen.id} 組，連索娜 ${chosen.units.length + 1} 隻` : "未揀，預設收起"}
        </span>
      </button>
      {open ? (
        <div className="collab-body">
          <p className="help-hint">
            {COLLAB_META.note} 撳你今場見到嘅棋收窄 40 組，確認之後先可以套上棋盤。
          </p>
          <div className="chip-row" role="group" aria-label="今場見到嘅棋">
            {POOL.map((champion) => (
              <button
                key={champion.id}
                type="button"
                className="chip"
                aria-pressed={picked.includes(champion.id)}
                onClick={() => toggle(champion.id)}
              >
                <UnitIcon champion={champion} size={28} />
                <span>{championName(champion)}</span>
              </button>
            ))}
          </div>
          <p className="help-hint">符合 {matches.length} 組。</p>
          <div className="collab-matches">
            {matches.slice(0, 8).map((group) => (
              <article key={group.id} className={`comp-card ${chosen?.id === group.id ? "is-chosen" : ""}`}>
                <header>
                  <span className="tier">#{group.id}</span>
                  <h3>{group.units.length} 隻 + 索娜</h3>
                  <button type="button" className="primary" onClick={() => void app.setCollabGroup(group.id)}>
                    {chosen?.id === group.id ? "已確認" : "確認呢組"}
                  </button>
                </header>
                <div className="comp-units">
                  {group.units.map((id) => {
                    const champion = CHAMPION_BY_ID.get(id);
                    return (
                      <div key={id} className="comp-unit" data-cost={champion?.cost ?? 0} title={champion ? championName(champion) : id}>
                        <UnitIcon champion={champion} size={32} />
                      </div>
                    );
                  })}
                  <div className="comp-unit" data-cost={sona?.cost ?? 7} title={sona ? championName(sona) : "索娜"}>
                    <UnitIcon champion={sona} size={32} />
                  </div>
                </div>
              </article>
            ))}
            {matches.length > 8 ? <p className="help-hint">再撳多幾隻先至睇得晒。</p> : null}
            {matches.length === 0 ? <p className="empty-copy">冇組同時有呢幾隻。試下減走一隻。</p> : null}
          </div>
          {chosen ? (
            <div className="collab-chosen">
              <p>已確認第 {chosen.id} 組。套上去會連索娜一齊換走嗰邊原有嘅棋。</p>
              <LineupApply championIds={collabLineupIds(chosen)} teamName={`今場合作第 ${chosen.id} 組`} />
              <button type="button" className="ghost" onClick={() => void app.setCollabGroup(null)}>
                清除，下一局再揀
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
