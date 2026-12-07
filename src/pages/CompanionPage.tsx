import { useEffect, useRef } from "react";
import { ChampionLibrary } from "../components/ChampionLibrary";
import { CollabPicker } from "../components/CollabPicker";
import { CompList } from "../components/CompList";
import { setDragBridge } from "../components/dragSession";
import { SeatColumn } from "../components/SeatColumn";
import { COMP_META } from "../data/comps";
import type { SeatDropInfo } from "../lib/boardDrop";
import { useCompanion } from "../state/CompanionContext";
import { useLayoutMode } from "../state/LayoutModeContext";

export function CompanionPage() {
  const app = useCompanion();
  const { mode, wide } = useLayoutMode();
  const dropRef = useRef(app.handleDragDrop);
  const columnsRef = useRef(app.columns);
  dropRef.current = app.handleDragDrop;
  columnsRef.current = app.columns;

  useEffect(() => {
    setDragBridge({
      seats: () =>
        columnsRef.current.map(
          (column): SeatDropInfo => ({
            columnId: column.id,
            editable: column.editable,
            role: column.title === "我" ? "mine" : column.title === "隊友" ? "mate" : "open",
          }),
        ),
      onDrop: (item, zone) => dropRef.current(item, zone),
    });
    return () => setDragBridge(null);
  }, []);

  return (
    <div className="companion">
      <CollabPicker />
      <div className={`companion-grid ${app.columns.length > 1 ? "two" : "one"}`}>
        <div className="seats">
          {app.columns.map((column) => (
            <SeatColumn
              key={column.id}
              column={column}
              onClaim={() => void app.claim(column.id)}
              onRelease={() => void app.releaseSeat()}
              onRemoveBoard={(iid) => void app.removeBoard(column.id, iid)}
              onRemoveHelp={(iid) => void app.removeHelp(column.id, iid)}
              onReorderHelp={(from, to) => void app.reorderHelp(column.id, from, to)}
            />
          ))}
        </div>
        {mode === "onepage" ? (
          <aside className="library-aside">
            <ChampionLibrary
              mode={app.libraryMode}
              onMode={app.setLibraryMode}
              addTarget={app.addTarget}
              onAddTarget={app.setAddTarget}
              showTarget={app.editForTeammate}
              blockedReason={app.blockedReason}
              onAdd={(champion) => void app.addChampion(champion)}
            />
          </aside>
        ) : null}
        {mode === "onepage" && wide ? (
          <aside className="comps-aside" aria-label="建議陣容">
            <header className="comps-panel-head">
              <h2>建議陣容</h2>
              <p>
                一次性快照，唔會自動更新。版本 {COMP_META.gameVersion}。
                <a href={COMP_META.source} target="_blank" rel="noreferrer">
                  來源：{COMP_META.sourceName}
                </a>
              </p>
            </header>
            <CompList compact />
          </aside>
        ) : null}
      </div>
    </div>
  );
}
