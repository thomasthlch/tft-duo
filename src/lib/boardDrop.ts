export type DragKind = "library" | "board";
export type DropPlace = "board" | "help";
export type SeatRole = "mine" | "mate" | "open";

export interface DragItem {
  kind: DragKind;
  championId: string;
  label: string;
  columnId?: string;
  iid?: string;
}

export interface DropZone {
  kind: DropPlace;
  columnId: string;
  editable: boolean;
}

export interface SeatDropInfo {
  columnId: string;
  editable: boolean;
  role: SeatRole;
}

export type DropDecision =
  | { type: "ignore" }
  | { type: "add"; columnId: string; place: DropPlace }
  | { type: "move"; fromColumnId: string; toColumnId: string; iid: string }
  | { type: "remove"; columnId: string; iid: string }
  | { type: "deny"; message: string };

export const DENY_SEAT = "先撳「我係呢邊」，先至可以加英雄。";
export const DENY_MATE = "先打開「代隊友改」，先至可以改隊友。";

function denyMessage(columnId: string, seats: SeatDropInfo[]): string {
  const seat = seats.find((item) => item.columnId === columnId);
  if (!seat || seat.role === "open") return DENY_SEAT;
  return DENY_MATE;
}

/** 拖放結果。幫忙順序本身嘅 ⋮⋮ 改次序唔經呢度。 */
export function decideDrop(item: DragItem, zone: DropZone | null, seats: SeatDropInfo[]): DropDecision {
  if (item.kind === "library") {
    if (!zone) return { type: "ignore" };
    if (!zone.editable) return { type: "deny", message: denyMessage(zone.columnId, seats) };
    return { type: "add", columnId: zone.columnId, place: zone.kind };
  }

  if (!item.columnId || !item.iid) return { type: "ignore" };
  if (!zone || zone.kind === "help") {
    // 拖出棋盤先移除。鬆手喺幫忙順序上面就當取消，避免誤刪。
    if (!zone) return { type: "remove", columnId: item.columnId, iid: item.iid };
    return { type: "ignore" };
  }
  if (zone.columnId === item.columnId) return { type: "ignore" };
  if (!zone.editable) return { type: "deny", message: denyMessage(zone.columnId, seats) };
  const source = seats.find((seat) => seat.columnId === item.columnId);
  if (source && !source.editable) return { type: "deny", message: denyMessage(item.columnId, seats) };
  return { type: "move", fromColumnId: item.columnId, toColumnId: zone.columnId, iid: item.iid };
}
