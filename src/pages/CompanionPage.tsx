import { ChampionLibrary } from "../components/ChampionLibrary";
import { SeatColumn } from "../components/SeatColumn";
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
  const { mode } = useLayoutMode();
  const link = app.roomCode ? `${window.location.origin}/r/${app.roomCode}` : "";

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
      </div>
    </div>
  );
}
