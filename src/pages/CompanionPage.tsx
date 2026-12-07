import { useEffect, useRef } from "react";
import { ChampionLibrary } from "../components/ChampionLibrary";
import { CompList } from "../components/CompList";
import { setDragBridge } from "../components/dragSession";
import { SeatColumn } from "../components/SeatColumn";
import { COMP_META } from "../data/comps";
import type { SeatDropInfo } from "../lib/boardDrop";
import { useCompanion } from "../state/CompanionContext";
import { useLayoutMode } from "../state/LayoutModeContext";

const STATUS_LABEL = {
  solo: "單人",
  connecting: "連接中",
  live: "已同步",
  error: "未連上",
} as const;

export function CompanionPage() {
  const app = useCompanion();
  const { mode, wide } = useLayoutMode();
  const link = app.roomCode ? `${window.location.origin}/r/${app.roomCode}` : "";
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
      <section className="room-bar" aria-label="房間">
        <div className="code-entry">
          <label>
            <span>6 位數字密碼</span>
            <input
              value={app.codeDraft}
              inputMode="numeric"
              autoComplete="off"
              placeholder="例如 482913"
              aria-label="6 位數字密碼"
              onChange={(event) => app.setCodeDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") app.enterDraft();
              }}
            />
          </label>
          <button type="button" className="primary" onClick={app.enterDraft}>
            進入房間
          </button>
          <button type="button" onClick={() => void app.randomRoom()}>
            隨機密碼
          </button>
        </div>
        <div className="room-meta">
          <p className={`status status-${app.status}`}>{STATUS_LABEL[app.status]}</p>
          {app.roomCode ? (
            <>
              <p className="room-code">{app.roomCode}</p>
              <input className="share-link" readOnly value={link} aria-label="房間連結" />
              <button type="button" onClick={() => void app.copyLink()}>
                複製連結
              </button>
              <button type="button" className="ghost" onClick={app.leaveRoom}>
                離開房間
              </button>
            </>
          ) : (
            <p className="room-hint">未入房。同一組密碼就會入同一間房，閒置 6 小時之後當新局。</p>
          )}
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.editForTeammate}
            onChange={(event) => app.setEditForTeammate(event.target.checked)}
          />
          <span>代隊友改</span>
        </label>
      </section>
      {app.banner ? (
        <p className="banner" role="status">
          {app.banner}
        </p>
      ) : null}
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
