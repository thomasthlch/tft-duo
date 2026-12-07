import { useState } from "react";
import { useCompanion } from "../state/CompanionContext";

const STATUS_LABEL = {
  solo: "單人",
  connecting: "連接中",
  live: "已同步",
  error: "未連上",
} as const;

export function RoomBar() {
  const app = useCompanion();
  const [details, setDetails] = useState(false);
  const link = app.roomCode ? `${window.location.origin}/r/${app.roomCode}` : "";

  return (
    <section className="room-bar compact" aria-label="房間">
      <div className="room-controls">
        <label className="room-code-field">
          <span className="sr-only">6 位數字密碼</span>
          <input
            value={app.codeDraft}
            inputMode="numeric"
            autoComplete="off"
            placeholder="482913"
            aria-label="6 位數字密碼"
            onChange={(event) => app.setCodeDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") app.enterDraft();
            }}
          />
        </label>
        <button type="button" className="primary" onClick={app.enterDraft}>
          入房
        </button>
        <button type="button" onClick={() => void app.randomRoom()}>
          隨機
        </button>
        <p className={`status status-${app.status}`}>{STATUS_LABEL[app.status]}</p>
        {app.roomCode ? <p className="room-code">{app.roomCode}</p> : null}
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.editForTeammate}
            onChange={(event) => app.setEditForTeammate(event.target.checked)}
          />
          <span>代隊友改</span>
        </label>
        <button type="button" className="ghost" aria-expanded={details} onClick={() => setDetails((value) => !value)}>
          {details ? "收起" : "房間"}
        </button>
      </div>
      {details ? (
        <div className="room-details">
          {app.roomCode ? (
            <>
              <input className="share-link" readOnly value={link} aria-label="房間連結" />
              <button type="button" onClick={() => void app.copyLink()}>
                複製連結
              </button>
              <button type="button" className="ghost" onClick={app.leaveRoom}>
                離開房間
              </button>
            </>
          ) : (
            <p className="room-hint">未入房。同一組密碼就入同一間房，閒置 6 小時之後當新局。</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
