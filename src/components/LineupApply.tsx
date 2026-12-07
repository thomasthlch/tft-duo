import { useState } from "react";
import { useCompanion } from "../state/CompanionContext";

export function LineupApply({
  championIds,
  teamName,
}: {
  championIds: string[];
  teamName: string;
}) {
  const app = useCompanion();
  const [pending, setPending] = useState<{
    columnId: string;
    who: string;
    place: "board" | "help";
  } | null>(null);

  function request(who: "我" | "隊友", place: "board" | "help") {
    const column = app.columns.find((item) => item.title === who);
    if (!column?.editable) {
      void app.replaceLineup(column?.id ?? (who === "我" ? "missing" : "solo-mate"), place, championIds);
      return;
    }
    setPending({ columnId: column.id, who, place });
  }

  const placeLabel = pending?.place === "help" ? "幫忙順序" : "棋盤";

  return (
    <div className="apply-row">
      <button type="button" onClick={() => request("我", "board")}>
        套去我
      </button>
      <button type="button" onClick={() => request("隊友", "board")}>
        套去隊友
      </button>
      <button type="button" className="ghost" onClick={() => request("我", "help")}>
        次序·我
      </button>
      <button type="button" className="ghost" onClick={() => request("隊友", "help")}>
        次序·隊友
      </button>
      {pending ? (
        <div className="confirm-pop" role="dialog" aria-modal="true" aria-labelledby="replace-title">
          <p id="replace-title">
            用「{teamName}」取代「{pending.who}」{placeLabel}？而家嗰排會被換走。
          </p>
          <div className="apply-row">
            <button type="button" onClick={() => setPending(null)}>
              取消
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                const next = pending;
                setPending(null);
                void app.replaceLineup(next.columnId, next.place, championIds);
              }}
            >
              取代
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
