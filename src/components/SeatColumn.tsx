import type { UnitRef } from "../lib/room";
import { BoardGrid } from "./BoardGrid";
import { HelpOrder } from "./HelpOrder";

export interface SeatColumnModel {
  id: string;
  title: string;
  subtitle: string;
  helpTitle: string;
  board: UnitRef[];
  helpOrder: UnitRef[];
  editable: boolean;
  showClaim: boolean;
  showRelease: boolean;
}

export function SeatColumn({
  column,
  onClaim,
  onRelease,
  onRemoveBoard,
  onRemoveHelp,
  onReorderHelp,
}: {
  column: SeatColumnModel;
  onClaim: () => void;
  onRelease: () => void;
  onRemoveBoard: (iid: string) => void;
  onRemoveHelp: (iid: string) => void;
  onReorderHelp: (from: number, to: number) => void;
}) {
  return (
    <section
      className="seat-card"
      data-role={column.title === "我" ? "me" : column.title === "隊友" ? "mate" : "open"}
      aria-label={column.title}
    >
      <header className="seat-head">
        <div>
          <h2>{column.title}</h2>
          <p>{column.subtitle}</p>
        </div>
        {column.showClaim ? (
          <button type="button" className="primary" onClick={onClaim}>
            我係呢邊
          </button>
        ) : null}
        {column.showRelease ? (
          <button type="button" className="ghost" onClick={onRelease}>
            離開呢個位
          </button>
        ) : null}
      </header>
      <div
        className="seat-block board-drop"
        data-drop="board"
        data-column={column.id}
        data-editable={column.editable ? "1" : "0"}
      >
        <h3>棋盤</h3>
        <p className="help-hint">撳走移除。拖去另一邊就搬過去，拖出棋盤就移除。</p>
        <BoardGrid
          columnId={column.id}
          units={column.board}
          editable={column.editable}
          onRemove={onRemoveBoard}
        />
      </div>
      <div
        className="seat-block help-drop"
        data-drop="help"
        data-column={column.id}
        data-editable={column.editable ? "1" : "0"}
      >
        <h3>{column.helpTitle}</h3>
        <p className="help-hint">呢度係想對方幫手嘅卡，唔係場上已經有嘅棋。撳走移除，拖 ⋮⋮ 改次序。英雄庫亦可以拖一隻落呢度。</p>
        <HelpOrder
          units={column.helpOrder}
          editable={column.editable}
          onRemove={onRemoveHelp}
          onReorder={onReorderHelp}
        />
      </div>
    </section>
  );
}
