import { describe, expect, it } from "vitest";
import {
  ROOM_TTL_MS,
  canEditSeat,
  decideRoomAction,
  formatRoomCode,
  moveItem,
  mySeatOf,
  normalizeRoomCode,
  pickRoomCode,
  reduceRoom,
  roomCodeFromLocation,
  type Room,
  type RoomOp,
} from "./room";

const NOW = 1_700_000_000_000;

function unit(iid: string, championId = "DA_19_Ahri") {
  return { iid, championId };
}

function enter(code: string, now = NOW) {
  return reduceRoom(null, code, { type: "touch" }, now);
}

describe("房間密碼", () => {
  it("只接受剛好 6 個數字", () => {
    expect(normalizeRoomCode("123456")).toBe("123456");
    expect(normalizeRoomCode(" 12-34 56 ")).toBe("123456");
    expect(normalizeRoomCode("001234")).toBe("001234");
    expect(normalizeRoomCode("12345")).toBeNull();
    expect(normalizeRoomCode("1234567")).toBeNull();
    expect(normalizeRoomCode("abcdef")).toBeNull();
  });

  it("由網址同查詢字串讀密碼", () => {
    expect(roomCodeFromLocation("/r/123456")).toBe("123456");
    expect(roomCodeFromLocation("/r/001234/")).toBe("001234");
    expect(roomCodeFromLocation("/comps", "?room=654321")).toBe("654321");
    expect(roomCodeFromLocation("/", "code=222333")).toBe("222333");
    expect(roomCodeFromLocation("/r/12345")).toBeNull();
    expect(roomCodeFromLocation("/library", "?room=12345")).toBeNull();
  });

  it("隨機密碼係 6 位，並且會避開仍然用緊嘅號碼", () => {
    expect(formatRoomCode(() => 0)).toBe("000000");
    expect(formatRoomCode(() => 0.999999)).toBe("999999");
    const taken = new Set(["111111", "222222"]);
    let n = 0;
    const code = pickRoomCode(
      (candidate) => taken.has(candidate),
      () => {
        n += 1;
        return n === 1 ? 0.111111 : n === 2 ? 0.222222 : 0.333333;
      },
    );
    expect(code).toBe("333333");
  });
});

describe("6 小時閒置", () => {
  it("未過期就加入，過期或者未存在就當新局", () => {
    expect(decideRoomAction(null, NOW)).toBe("create");
    expect(decideRoomAction({ updatedAt: NOW - ROOM_TTL_MS + 1 }, NOW)).toBe("join");
    expect(decideRoomAction({ updatedAt: NOW - ROOM_TTL_MS }, NOW)).toBe("create");
    expect(decideRoomAction({ updatedAt: NOW - ROOM_TTL_MS - 1 }, NOW)).toBe("create");
  });

  it("活躍房間唔會被後來嘅人清走", () => {
    const created = enter("123456");
    const withUnit = reduceRoom(
      created.room,
      "123456",
      { type: "addBoard", seat: "A", unit: unit("a") },
      NOW + 1000,
    );
    const joined = reduceRoom(withUnit.room, "123456", { type: "touch" }, NOW + 2000);
    expect(joined.reset).toBe(false);
    expect(joined.room.boards.A).toEqual([unit("a")]);
    expect(decideRoomAction(joined.room, NOW + 2000)).toBe("join");
  });

  it("超過 6 小時冇活動，下一次寫入會開新局", () => {
    const created = enter("123456");
    const filled = reduceRoom(
      created.room,
      "123456",
      { type: "addHelp", seat: "A", unit: unit("h") },
      NOW + 1000,
    );
    const later = NOW + ROOM_TTL_MS + 1000;
    const restarted = reduceRoom(filled.room, "123456", { type: "touch" }, later);
    expect(restarted.reset).toBe(true);
    expect(restarted.room.boards.A).toEqual([]);
    expect(restarted.room.helpOrders.A).toEqual([]);
    expect(restarted.room.seats).toEqual({ A: null, B: null });
  });
});

describe("座位同編輯權", () => {
  it("我係呢邊先至可以改自己，代隊友改先至可以改另一邊", () => {
    expect(canEditSeat({ target: "A", mySeat: null, editForTeammate: true })).toBe(false);
    expect(canEditSeat({ target: "A", mySeat: "A", editForTeammate: false })).toBe(true);
    expect(canEditSeat({ target: "B", mySeat: "A", editForTeammate: false })).toBe(false);
    expect(canEditSeat({ target: "B", mySeat: "A", editForTeammate: true })).toBe(true);
  });

  it("空位會帶入自己同隊友草稿；有人嘅位唔可以搶", () => {
    const room = enter("123456").room;
    const claimed = reduceRoom(
      room,
      "123456",
      {
        type: "claim",
        seat: "A",
        clientId: "me",
        seed: { board: [unit("b1")], helpOrder: [unit("h1", "DA_Ziggs19")] },
        mateSeed: { board: [unit("m1", "DA_Lulu19")], helpOrder: [] },
      },
      NOW + 1,
    );
    expect(claimed.applied).toBe(true);
    expect(claimed.room.seats.A).toBe("me");
    expect(claimed.room.boards.A).toEqual([unit("b1")]);
    expect(claimed.room.helpOrders.A.map((item) => item.championId)).toEqual(["DA_Ziggs19"]);
    expect(claimed.room.boards.B).toEqual([unit("m1", "DA_Lulu19")]);
    expect(claimed.room.seats.B).toBeNull();

    const stolen = reduceRoom(
      claimed.room,
      "123456",
      { type: "claim", seat: "A", clientId: "other" },
      NOW + 2,
    );
    expect(stolen.applied).toBe(false);
    expect(stolen.room.seats.A).toBe("me");
    expect(mySeatOf(stolen.room.seats, "me")).toBe("A");
  });

  it("隊友位已有資料就唔好用草稿覆蓋", () => {
    let room = enter("123456").room;
    room = reduceRoom(
      room,
      "123456",
      { type: "addBoard", seat: "B", unit: unit("kept", "DA_Jinx19") },
      NOW + 1,
    ).room;
    const claimed = reduceRoom(
      room,
      "123456",
      {
        type: "claim",
        seat: "A",
        clientId: "me",
        mateSeed: { board: [unit("draft")], helpOrder: [] },
      },
      NOW + 2,
    );
    expect(claimed.room.boards.B).toEqual([unit("kept", "DA_Jinx19")]);
  });

  it("只可以離開自己嘅位", () => {
    const claimed = reduceRoom(
      enter("123456").room,
      "123456",
      { type: "claim", seat: "A", clientId: "me" },
      NOW + 1,
    ).room;
    const rejected = reduceRoom(
      claimed,
      "123456",
      { type: "release", seat: "A", clientId: "other" },
      NOW + 2,
    );
    expect(rejected.applied).toBe(false);
    const released = reduceRoom(
      claimed,
      "123456",
      { type: "release", seat: "A", clientId: "me" },
      NOW + 2,
    );
    expect(released.room.seats.A).toBeNull();
  });
});

describe("棋盤同幫忙順序", () => {
  function seatA(now = NOW): Room {
    return reduceRoom(
      enter("123456", now).room,
      "123456",
      { type: "claim", seat: "A", clientId: "me" },
      now + 1,
    ).room;
  }

  it("同一隻英雄可以重複，幫手次序亦可以加未上棋盤嘅卡", () => {
    let room = seatA();
    room = reduceRoom(room, "123456", { type: "addBoard", seat: "A", unit: unit("1") }, NOW + 2).room;
    room = reduceRoom(room, "123456", { type: "addBoard", seat: "A", unit: unit("2") }, NOW + 3).room;
    const helped = reduceRoom(
      room,
      "123456",
      { type: "addHelp", seat: "A", unit: unit("3", "DA_Sona19") },
      NOW + 4,
    );
    expect(helped.room.boards.A).toHaveLength(2);
    expect(helped.room.boards.A.every((item) => item.championId === "DA_19_Ahri")).toBe(true);
    expect(helped.room.helpOrders.A).toEqual([unit("3", "DA_Sona19")]);
    expect(helped.room.boards.A.some((item) => item.championId === "DA_Sona19")).toBe(false);
  });

  it("兩個客戶端見到同一份次序", () => {
    const listeners: Array<(room: Room) => void> = [];
    let current = enter("123456").room;
    current = reduceRoom(
      current,
      "123456",
      { type: "claim", seat: "A", clientId: "ally" },
      NOW + 1,
    ).room;
    current = reduceRoom(
      current,
      "123456",
      { type: "claim", seat: "B", clientId: "mate" },
      NOW + 2,
    ).room;

    function commit(op: RoomOp, now: number) {
      const result = reduceRoom(current, "123456", op, now);
      current = result.room;
      listeners.forEach((listener) => listener(current));
      return result;
    }

    const seen: Record<string, Room> = {};
    listeners.push((room) => {
      seen.ally = room;
    });
    listeners.push((room) => {
      seen.mate = room;
    });

    commit({ type: "addHelp", seat: "A", unit: unit("h1", "DA_Jinx19") }, NOW + 3);
    commit({ type: "addHelp", seat: "A", unit: unit("h2", "DA_Ziggs19") }, NOW + 4);
    commit({ type: "reorderHelp", seat: "A", from: 0, to: 1 }, NOW + 5);
    commit({ type: "addBoard", seat: "B", unit: unit("b1", "DA_Lulu19") }, NOW + 6);

    expect(seen.ally.helpOrders.A.map((item) => item.championId)).toEqual([
      "DA_Ziggs19",
      "DA_Jinx19",
    ]);
    expect(seen.mate).toBe(seen.ally);
    expect(seen.mate.boards.B.map((item) => item.championId)).toEqual(["DA_Lulu19"]);
    expect(decideRoomAction(seen.mate, NOW + 6)).toBe("join");
  });

  it("撳走同拖曳", () => {
    let room = seatA();
    room = reduceRoom(room, "123456", { type: "addHelp", seat: "A", unit: unit("1", "DA_Zoe19") }, NOW + 2).room;
    room = reduceRoom(room, "123456", { type: "addHelp", seat: "A", unit: unit("2", "DA_Jinx19") }, NOW + 3).room;
    room = reduceRoom(room, "123456", { type: "addHelp", seat: "A", unit: unit("3", "DA_Sona19") }, NOW + 4).room;
    const moved = moveItem(room.helpOrders.A, 2, 0);
    expect(moved.map((item) => item.iid)).toEqual(["3", "1", "2"]);
    expect(room.helpOrders.A.map((item) => item.iid)).toEqual(["1", "2", "3"]);
    const reordered = reduceRoom(room, "123456", { type: "reorderHelp", seat: "A", from: 2, to: 0 }, NOW + 5);
    expect(reordered.room.helpOrders.A.map((item) => item.iid)).toEqual(["3", "1", "2"]);
    const removed = reduceRoom(reordered.room, "123456", { type: "removeHelp", seat: "A", iid: "1" }, NOW + 6);
    expect(removed.room.helpOrders.A.map((item) => item.iid)).toEqual(["3", "2"]);
    const noop = reduceRoom(removed.room, "123456", { type: "reorderHelp", seat: "A", from: 0, to: 0 }, NOW + 7);
    expect(noop.applied).toBe(false);
  });

  it("拖棋可以搬去另一邊，滿咗或者搵唔到就唔郁", () => {
    let room = seatA();
    room = reduceRoom(room, "123456", { type: "claim", seat: "B", clientId: "mate" }, NOW + 2).room;
    room = reduceRoom(room, "123456", { type: "addBoard", seat: "A", unit: unit("move", "DA_Jinx19") }, NOW + 3).room;
    const moved = reduceRoom(room, "123456", { type: "moveBoard", from: "A", to: "B", iid: "move" }, NOW + 4);
    expect(moved.applied).toBe(true);
    expect(moved.room.boards.A).toEqual([]);
    expect(moved.room.boards.B).toEqual([unit("move", "DA_Jinx19")]);
    const missing = reduceRoom(moved.room, "123456", { type: "moveBoard", from: "B", to: "A", iid: "nope" }, NOW + 5);
    expect(missing.applied).toBe(false);
    expect(missing.room.boards.B).toEqual([unit("move", "DA_Jinx19")]);
    let full = moved.room;
    for (let index = 0; index < 20; index += 1) {
      full = reduceRoom(full, "123456", { type: "addBoard", seat: "A", unit: unit(`f${index}`) }, NOW + 10 + index).room;
    }
    const blocked = reduceRoom(full, "123456", { type: "moveBoard", from: "B", to: "A", iid: "move" }, NOW + 40);
    expect(blocked.applied).toBe(false);
    expect(blocked.room.boards.B).toEqual([unit("move", "DA_Jinx19")]);
    expect(blocked.room.boards.A).toHaveLength(20);
  });

  it("取代成隊會換走舊棋，唔會併埋；合作組號可以記住同清走", () => {
    let room = seatA();
    room = reduceRoom(room, "123456", { type: "addBoard", seat: "A", unit: unit("old") }, NOW + 2).room;
    const replaced = reduceRoom(
      room,
      "123456",
      { type: "replaceUnits", seat: "A", place: "board", units: [unit("new", "DA_Sona19")] },
      NOW + 3,
    );
    expect(replaced.applied).toBe(true);
    expect(replaced.room.boards.A).toEqual([unit("new", "DA_Sona19")]);
    expect(replaced.room.helpOrders.A).toEqual([]);
    const collab = reduceRoom(replaced.room, "123456", { type: "setCollab", collabId: "12" }, NOW + 4);
    expect(collab.room.collabId).toBe("12");
    expect(collab.room.boards.A).toEqual([unit("new", "DA_Sona19")]);
    const cleared = reduceRoom(collab.room, "123456", { type: "setCollab", collabId: null }, NOW + 5);
    expect(cleared.room.collabId).toBeNull();
    const bad = reduceRoom(cleared.room, "123456", { type: "setCollab", collabId: "41" }, NOW + 6);
    expect(bad.applied).toBe(false);
    expect(bad.room.collabId).toBeNull();
  });

  it("已入座先至可以用本機草稿覆蓋自己嗰邊", () => {
    const room = seatA();
    const replaced = reduceRoom(
      room,
      "123456",
      {
        type: "replaceSeat",
        seat: "A",
        clientId: "me",
        board: [unit("local")],
        helpOrder: [unit("help", "DA_Kayle19")],
      },
      NOW + 5,
    );
    expect(replaced.applied).toBe(true);
    expect(replaced.room.boards.A).toEqual([unit("local")]);
    const blocked = reduceRoom(
      replaced.room,
      "123456",
      {
        type: "replaceSeat",
        seat: "A",
        clientId: "other",
        board: [unit("nope")],
        helpOrder: [],
      },
      NOW + 6,
    );
    expect(blocked.applied).toBe(false);
    expect(blocked.room.boards.A).toEqual([unit("local")]);
  });

  it("只可以填入未有人、未有棋嘅另一邊", () => {
    const room = seatA();
    const seeded = reduceRoom(
      room,
      "123456",
      { type: "seedOpenSeat", seat: "B", board: [unit("mate", "DA_Lulu19")], helpOrder: [] },
      NOW + 5,
    );
    expect(seeded.applied).toBe(true);
    expect(seeded.room.seats.B).toBeNull();
    const again = reduceRoom(
      seeded.room,
      "123456",
      { type: "seedOpenSeat", seat: "B", board: [unit("nope")], helpOrder: [] },
      NOW + 6,
    );
    expect(again.applied).toBe(false);
    expect(again.room.boards.B).toEqual([unit("mate", "DA_Lulu19")]);
  });
});
