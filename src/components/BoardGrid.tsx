import { CHAMPION_BY_ID, iconUrl } from "../data/champions";
import type { UnitRef } from "../lib/room";
import { trackDrag } from "./dragSession";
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
      {units.length === 0 ? <p className="empty-copy">未有棋。拖落嚟，或者撳英雄庫。</p> : null}
      {units.map((unit) => {
        const champion = CHAMPION_BY_ID.get(unit.championId);
        const label = unitLabel(champion, unit.championId);
        return (
          <div key={unit.iid} className="board-unit" data-cost={champion?.cost ?? 0}>
            <span className="portrait">
              <UnitIcon champion={champion} size={48} />
              {editable ? (
                <button
                  type="button"
                  className="remove-x"
                  aria-label={`移除 ${label}`}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    event.preventDefault();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(unit.iid);
                  }}
                >
                  ×
                </button>
              ) : null}
            </span>
            {editable ? (
              <button
                type="button"
                className="drag-handle"
                aria-label={`拖曳 ${label}`}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  trackDrag(event, () => ({
                    kind: "board",
                    championId: unit.championId,
                    label,
                    columnId,
                    iid: unit.iid,
                    icon: champion ? iconUrl(champion) : null,
                  }));
                }}
              >
                ⋮⋮
              </button>
            ) : null}
            <span className="board-unit-name">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
