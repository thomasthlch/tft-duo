import { CHAMPION_BY_ID } from "../data/champions";
import type { UnitRef } from "../lib/room";
import { UnitIcon, unitLabel } from "./UnitIcon";

export function BoardGrid({
  units,
  editable,
  onRemove,
}: {
  units: UnitRef[];
  editable: boolean;
  onRemove: (iid: string) => void;
}) {
  if (units.length === 0) {
    return <p className="empty-copy">未有棋子。去英雄庫撳圖示加一隻。</p>;
  }
  return (
    <div className="board-grid">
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
            onClick={() => editable && onRemove(unit.iid)}
          >
            <UnitIcon champion={champion} size={64} />
            <span className="board-unit-name">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
