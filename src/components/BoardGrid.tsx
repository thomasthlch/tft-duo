import { CHAMPION_BY_ID, iconUrl } from "../data/champions";
import type { UnitRef } from "../lib/room";
import { consumeSuppressedClick, trackDrag } from "./dragSession";
import { UnitIcon, unitLabel } from "./UnitIcon";

export function BoardGrid({
  columnId,
  units,
  editable,
  onRemove,
}: {
  columnId: string;
  units: UnitRef[];
  editable: boolean;
  onRemove: (iid: string) => void;
}) {
  return (
    <div className={`board-grid ${units.length === 0 ? "is-empty" : ""}`}>
      {units.length === 0 ? <p className="empty-copy">未有棋子。撳英雄庫，或者拖一隻落呢度。</p> : null}
      {units.map((unit) => {
        const champion = CHAMPION_BY_ID.get(unit.championId);
        const label = unitLabel(champion, unit.championId);
        return (
          <button
            key={unit.iid}
            type="button"
            className="board-unit"
            data-cost={champion?.cost ?? 0}
            disabled={!editable}
            aria-label={editable ? `移除 ${label}` : label}
            onPointerDown={(event) => {
              if (!editable) return;
              trackDrag(event, () => ({
                kind: "board",
                championId: unit.championId,
                label,
                columnId,
                iid: unit.iid,
                icon: champion ? iconUrl(champion) : null,
              }));
            }}
            onClick={(event) => {
              if (consumeSuppressedClick(event)) return;
              if (editable) onRemove(unit.iid);
            }}
          >
            <UnitIcon champion={champion} size={64} />
            <span className="board-unit-name">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
