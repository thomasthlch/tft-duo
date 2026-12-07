export const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
export const MAX_BOARD = 20;
export const MAX_HELP = 12;

export type SeatId = "A" | "B";

export interface UnitRef {
  iid: string;
  championId: string;
}

export interface Seats {
  A: string | null;
  B: string | null;
}

export interface Room {
  code: string;
  createdAt: number;
  updatedAt: number;
  seats: Seats;
  boards: Record<SeatId, UnitRef[]>;
  helpOrders: Record<SeatId, UnitRef[]>;
  /** 今場合作組號 1–40；未揀係 null。 */
  collabId: string | null;
}

export interface UnitListSeed {
  board: UnitRef[];
  helpOrder: UnitRef[];
}

export type RoomOp =
  | { type: "touch" }
  | {
      type: "claim";
      seat: SeatId;
      clientId: string;
      seed?: UnitListSeed;
      mateSeed?: UnitListSeed;
    }
  | { type: "release"; seat: SeatId; clientId: string }
  | { type: "seedOpenSeat"; seat: SeatId; board: UnitRef[]; helpOrder: UnitRef[] }
  | {
      type: "replaceSeat";
      seat: SeatId;
      clientId: string;
      board: UnitRef[];
      helpOrder: UnitRef[];
    }
  | { type: "addBoard"; seat: SeatId; unit: UnitRef }
  | { type: "removeBoard"; seat: SeatId; iid: string }
  | { type: "moveBoard"; from: SeatId; to: SeatId; iid: string }
  | { type: "addHelp"; seat: SeatId; unit: UnitRef }
  | { type: "removeHelp"; seat: SeatId; iid: string }
  | { type: "reorderHelp"; seat: SeatId; from: number; to: number }
  | { type: "replaceUnits"; seat: SeatId; place: "board" | "help"; units: UnitRef[] }
  | { type: "setCollab"; collabId: string | null };

export interface ReduceResult {
  room: Room;
  /** 舊文件存在，但閒置已超過 6 小時，內容已清走再開。 */
  reset: boolean;
  applied: boolean;
}

export function emptyRoom(code: string, now: number): Room {
  return {
    code,
    createdAt: now,
    updatedAt: now,
    seats: { A: null, B: null },
    boards: { A: [], B: [] },
    helpOrders: { A: [], B: [] },
    collabId: null,
  };
}

export function isCollabRoomId(id: string | null | undefined): id is string {
  return typeof id === "string" && /^([1-9]|[1-3][0-9]|40)$/.test(id);
}

export function otherSeat(seat: SeatId): SeatId {
  return seat === "A" ? "B" : "A";
}

export function normalizeRoomCode(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}

export function roomCodeFromLocation(pathname: string, search = ""): string | null {
  const match = pathname.match(/\/r\/(\d{6})\/?$/);
  if (match) return match[1];
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const query = params.get("room") ?? params.get("code");
  return query && /^\d{6}$/.test(query) ? query : null;
}

export function isRoomActive(updatedAt: number, now: number): boolean {
  return now - updatedAt < ROOM_TTL_MS;
}

export function decideRoomAction(
  existing: { updatedAt: number } | null,
  now: number,
): "join" | "create" {
  if (!existing) return "create";
  return isRoomActive(existing.updatedAt, now) ? "join" : "create";
}

function defaultRng(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function formatRoomCode(rng: () => number = defaultRng): string {
  const n = Math.floor(rng() * 1_000_000) % 1_000_000;
  return n.toString().padStart(6, "0");
}

/** 隨機密碼盡量避開仍然活躍嘅房；如果連試幾次都撞到，最後一組會加入原房。 */
export function pickRoomCode(
  isTaken: (code: string) => boolean,
  rng: () => number = defaultRng,
  attempts = 8,
): string {
  let code = formatRoomCode(rng);
  for (let i = 0; i < attempts && isTaken(code); i += 1) {
    code = formatRoomCode(rng);
  }
  return code;
}

export function mySeatOf(seats: Seats, clientId: string): SeatId | null {
  if (seats.A === clientId) return "A";
  if (seats.B === clientId) return "B";
  return null;
}

export function canEditSeat(args: {
  target: SeatId;
  mySeat: SeatId | null;
  editForTeammate: boolean;
}): boolean {
  if (!args.mySeat) return false;
  if (args.target === args.mySeat) return true;
  return args.editForTeammate;
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to) return list;
  if (from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function cloneUnits(list: UnitRef[]): UnitRef[] {
  return list.map((unit) => ({ iid: unit.iid, championId: unit.championId }));
}

function listsEmpty(room: Room, seat: SeatId): boolean {
  return room.boards[seat].length === 0 && room.helpOrders[seat].length === 0;
}

function withUnits(
  room: Room,
  kind: "boards" | "helpOrders",
  seat: SeatId,
  list: UnitRef[],
  now: number,
): Room {
  return {
    ...room,
    updatedAt: now,
    [kind]: {
      ...room[kind],
      [seat]: list,
    },
  };
}

function apply(room: Room, op: RoomOp, now: number): { room: Room; ok: boolean } {
  switch (op.type) {
    case "touch":
      return { room: { ...room, updatedAt: now }, ok: true };
    case "claim": {
      const holder = room.seats[op.seat];
      if (holder && holder !== op.clientId) return { room, ok: false };
      const firstClaim = holder !== op.clientId;
      const next: Room = {
        ...room,
        updatedAt: now,
        seats: { ...room.seats, [op.seat]: op.clientId },
        boards: { A: room.boards.A, B: room.boards.B },
        helpOrders: { A: room.helpOrders.A, B: room.helpOrders.B },
      };
      if (firstClaim && listsEmpty(room, op.seat) && op.seed) {
        next.boards = { ...next.boards, [op.seat]: cloneUnits(op.seed.board).slice(0, MAX_BOARD) };
        next.helpOrders = {
          ...next.helpOrders,
          [op.seat]: cloneUnits(op.seed.helpOrder).slice(0, MAX_HELP),
        };
      }
      if (op.mateSeed) {
        const other = otherSeat(op.seat);
        const hasMate = op.mateSeed.board.length + op.mateSeed.helpOrder.length > 0;
        if (hasMate && !next.seats[other] && listsEmpty(next, other)) {
          next.boards = {
            ...next.boards,
            [other]: cloneUnits(op.mateSeed.board).slice(0, MAX_BOARD),
          };
          next.helpOrders = {
            ...next.helpOrders,
            [other]: cloneUnits(op.mateSeed.helpOrder).slice(0, MAX_HELP),
          };
        }
      }
      return { room: next, ok: true };
    }
    case "release": {
      if (room.seats[op.seat] !== op.clientId) return { room, ok: false };
      return {
        room: {
          ...room,
          updatedAt: now,
          seats: { ...room.seats, [op.seat]: null },
        },
        ok: true,
      };
    }
    case "seedOpenSeat": {
      if (room.seats[op.seat] || !listsEmpty(room, op.seat)) return { room, ok: false };
      if (op.board.length + op.helpOrder.length === 0) return { room, ok: false };
      return {
        room: {
          ...room,
          updatedAt: now,
          boards: { ...room.boards, [op.seat]: cloneUnits(op.board).slice(0, MAX_BOARD) },
          helpOrders: {
            ...room.helpOrders,
            [op.seat]: cloneUnits(op.helpOrder).slice(0, MAX_HELP),
          },
        },
        ok: true,
      };
    }
    case "replaceSeat": {
      if (room.seats[op.seat] !== op.clientId) return { room, ok: false };
      const replaced: Room = {
        ...room,
        updatedAt: now,
        boards: { ...room.boards, [op.seat]: cloneUnits(op.board).slice(0, MAX_BOARD) },
        helpOrders: {
          ...room.helpOrders,
          [op.seat]: cloneUnits(op.helpOrder).slice(0, MAX_HELP),
        },
      };
      return { room: replaced, ok: true };
    }
    case "addBoard": {
      if (room.boards[op.seat].length >= MAX_BOARD) return { room, ok: false };
      return {
        room: withUnits(room, "boards", op.seat, [...room.boards[op.seat], op.unit], now),
        ok: true,
      };
    }
    case "removeBoard": {
      const list = room.boards[op.seat].filter((unit) => unit.iid !== op.iid);
      if (list.length === room.boards[op.seat].length) return { room, ok: false };
      return { room: withUnits(room, "boards", op.seat, list, now), ok: true };
    }
    case "moveBoard": {
      if (op.from === op.to) return { room, ok: true };
      const fromList = room.boards[op.from];
      const unit = fromList.find((item) => item.iid === op.iid);
      if (!unit) return { room, ok: false };
      if (room.boards[op.to].length >= MAX_BOARD) return { room, ok: false };
      return {
        room: {
          ...room,
          updatedAt: now,
          boards: {
            ...room.boards,
            [op.from]: fromList.filter((item) => item.iid !== op.iid),
            [op.to]: [...room.boards[op.to], unit],
          },
        },
        ok: true,
      };
    }
    case "addHelp": {
      if (room.helpOrders[op.seat].length >= MAX_HELP) return { room, ok: false };
      return {
        room: withUnits(room, "helpOrders", op.seat, [...room.helpOrders[op.seat], op.unit], now),
        ok: true,
      };
    }
    case "removeHelp": {
      const list = room.helpOrders[op.seat].filter((unit) => unit.iid !== op.iid);
      if (list.length === room.helpOrders[op.seat].length) return { room, ok: false };
      return { room: withUnits(room, "helpOrders", op.seat, list, now), ok: true };
    }
    case "reorderHelp": {
      const moved = moveItem(room.helpOrders[op.seat], op.from, op.to);
      if (moved === room.helpOrders[op.seat]) return { room, ok: false };
      return { room: withUnits(room, "helpOrders", op.seat, moved, now), ok: true };
    }
    case "replaceUnits": {
      const max = op.place === "board" ? MAX_BOARD : MAX_HELP;
      if (op.units.length > max) return { room, ok: false };
      const key = op.place === "board" ? "boards" : "helpOrders";
      return { room: withUnits(room, key, op.seat, cloneUnits(op.units), now), ok: true };
    }
    case "setCollab": {
      if (op.collabId !== null && !isCollabRoomId(op.collabId)) return { room, ok: false };
      return { room: { ...room, updatedAt: now, collabId: op.collabId }, ok: true };
    }
    default:
      return { room, ok: false };
  }
}

export function reduceRoom(
  existing: Room | null,
  code: string,
  op: RoomOp,
  now: number,
): ReduceResult {
  const stale = Boolean(existing) && !isRoomActive(existing!.updatedAt, now);
  const base = !existing || stale ? emptyRoom(code, existing?.createdAt ?? now) : existing;
  const applied = apply(base, op, now);
  return { room: applied.room, reset: stale, applied: applied.ok };
}
