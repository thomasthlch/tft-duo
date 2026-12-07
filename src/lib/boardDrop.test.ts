import { describe, expect, it } from "vitest";
import { DENY_MATE, DENY_SEAT, decideDrop, type DragItem, type SeatDropInfo } from "./boardDrop";

const mine: SeatDropInfo = { columnId: "solo-me", editable: true, role: "mine" };
const mateLocked: SeatDropInfo = { columnId: "solo-mate", editable: false, role: "mate" };
const mateOpen: SeatDropInfo = { columnId: "solo-mate", editable: true, role: "mate" };
const unseated: SeatDropInfo = { columnId: "seat-A", editable: false, role: "open" };

const library: DragItem = { kind: "library", championId: "DA_19_Ahri", label: "阿璃" };
const board: DragItem = {
  kind: "board",
  championId: "DA_19_Ahri",
  label: "阿璃",
  columnId: "solo-me",
  iid: "u1",
};

describe("拖放棋盤", () => {
  it("英雄庫拖去棋盤或者幫忙順序就加入", () => {
    expect(decideDrop(library, { kind: "board", columnId: "solo-me", editable: true }, [mine])).toEqual({
      type: "add",
      columnId: "solo-me",
      place: "board",
    });
    expect(decideDrop(library, { kind: "help", columnId: "solo-me", editable: true }, [mine])).toEqual({
      type: "add",
      columnId: "solo-me",
      place: "help",
    });
  });

  it("英雄庫拖去空白位就當冇拖過", () => {
    expect(decideDrop(library, null, [mine]).type).toBe("ignore");
  });

  it("未開代隊友改，拖去隊友會拒絕", () => {
    const decision = decideDrop(library, { kind: "board", columnId: "solo-mate", editable: false }, [
      mine,
      mateLocked,
    ]);
    expect(decision).toEqual({ type: "deny", message: DENY_MATE });
  });

  it("未入座，拖去空位會叫人先坐低", () => {
    const decision = decideDrop(library, { kind: "board", columnId: "seat-A", editable: false }, [unseated]);
    expect(decision).toEqual({ type: "deny", message: DENY_SEAT });
  });

  it("棋盤棋子拖去另一邊就搬，拖出棋盤就移除，拖回自己或者幫忙順序就唔郁", () => {
    expect(
      decideDrop(board, { kind: "board", columnId: "solo-mate", editable: true }, [mine, mateOpen]),
    ).toEqual({
      type: "move",
      fromColumnId: "solo-me",
      toColumnId: "solo-mate",
      iid: "u1",
    });
    expect(decideDrop(board, null, [mine])).toEqual({ type: "remove", columnId: "solo-me", iid: "u1" });
    expect(decideDrop(board, { kind: "board", columnId: "solo-me", editable: true }, [mine]).type).toBe("ignore");
    expect(decideDrop(board, { kind: "help", columnId: "solo-me", editable: true }, [mine]).type).toBe("ignore");
  });

  it("棋盤拖去未開放嘅隊友邊會拒絕，而且唔當移除", () => {
    const decision = decideDrop(board, { kind: "board", columnId: "solo-mate", editable: false }, [
      mine,
      mateLocked,
    ]);
    expect(decision).toEqual({ type: "deny", message: DENY_MATE });
  });
});
