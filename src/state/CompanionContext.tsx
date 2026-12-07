import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CHAMPION_BY_ID, championName, type Champion } from "../data/champions";
import {
  DENY_MATE,
  DENY_SEAT,
  decideDrop,
  type DragItem,
  type DropZone,
  type SeatDropInfo,
} from "../lib/boardDrop";
import {
  commitRoom,
  explainSyncError,
  firebaseReady,
  roomIsActive,
  subscribeRoom,
} from "../lib/firebase";
import {
  MAX_BOARD,
  MAX_HELP,
  canEditSeat,
  formatRoomCode,
  mySeatOf,
  normalizeRoomCode,
  otherSeat,
  roomCodeFromLocation,
  type Room,
  type SeatId,
  type UnitRef,
} from "../lib/room";
import {
  getClientId,
  isSoloDirty,
  loadCollab,
  loadEditForTeammate,
  loadSolo,
  newIid,
  saveCollab,
  saveEditForTeammate,
  saveSolo,
  setSoloDirty,
  type SoloState,
} from "../lib/solo";
import type { SeatColumnModel } from "../components/SeatColumn";
import { useLayoutMode } from "./LayoutModeContext";

const LAST_ROOM = "tft-duo:last-room";

type Status = "solo" | "connecting" | "live" | "error";
type LibraryMode = "board" | "help";
type AddTarget = "me" | "mate";

interface CompanionValue {
  firebaseOn: boolean;
  status: Status;
  banner: string | null;
  toast: string | null;
  roomCode: string | null;
  editForTeammate: boolean;
  setEditForTeammate: (enabled: boolean) => void;
  libraryMode: LibraryMode;
  setLibraryMode: (mode: LibraryMode) => void;
  addTarget: AddTarget;
  setAddTarget: (target: AddTarget) => void;
  codeDraft: string;
  setCodeDraft: (value: string) => void;
  columns: SeatColumnModel[];
  blockedReason: string | null;
  enterDraft: () => void;
  randomRoom: () => Promise<void>;
  leaveRoom: () => void;
  copyLink: () => Promise<void>;
  claim: (columnId: string) => Promise<void>;
  releaseSeat: () => Promise<void>;
  addChampion: (champion: Champion) => Promise<void>;
  removeBoard: (columnId: string, iid: string) => Promise<void>;
  removeHelp: (columnId: string, iid: string) => Promise<void>;
  reorderHelp: (columnId: string, from: number, to: number) => Promise<void>;
  handleDragDrop: (item: DragItem, zone: DropZone | null) => void;
  collabId: string | null;
  setCollabGroup: (collabId: string | null) => Promise<void>;
  replaceLineup: (columnId: string, place: "board" | "help", championIds: string[]) => Promise<boolean>;
}

const CompanionContext = createContext<CompanionValue | null>(null);

function columnSeat(columnId: string): SeatId | null {
  if (columnId.endsWith("-A")) return "A";
  if (columnId.endsWith("-B")) return "B";
  return null;
}

export function CompanionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const layout = useLayoutMode();
  const showBothSeats = layout.mode === "onepage" && layout.wide;
  const urlCode = roomCodeFromLocation(location.pathname, location.search);
  const clientId = useMemo(() => getClientId(), []);
  const [solo, setSolo] = useState<SoloState>(() => loadSolo());
  const [room, setRoom] = useState<Room | null>(null);
  const [activeCode, setActiveCode] = useState<string | null>(() => {
    const fromUrl = roomCodeFromLocation(window.location.pathname, window.location.search);
    if (fromUrl) return fromUrl;
    const saved = sessionStorage.getItem(LAST_ROOM);
    return saved && /^\d{6}$/.test(saved) ? saved : null;
  });
  const [status, setStatus] = useState<Status>(activeCode ? "connecting" : "solo");
  const [banner, setBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editForTeammate, setEditFlag] = useState(() => loadEditForTeammate());
  const [libraryMode, setLibraryMode] = useState<LibraryMode>("board");
  const [addTarget, setAddTarget] = useState<AddTarget>("me");
  const [codeDraft, setCodeDraft] = useState("");
  const [soloCollab, setSoloCollab] = useState<string | null>(() => loadCollab());
  const pushed = useRef(false);

  const mySeat = room ? mySeatOf(room.seats, clientId) : null;
  const firebaseOn = firebaseReady();

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (urlCode) setActiveCode(urlCode);
  }, [urlCode]);

  useEffect(() => {
    pushed.current = false;
  }, [activeCode]);

  useEffect(() => {
    if (!activeCode) {
      setRoom(null);
      setStatus("solo");
      return;
    }
    if (!firebaseOn) {
      setStatus("error");
      setBanner("未設定 Firebase。單人模式可以用；要開房間請先抄 .env.example 做 .env.local。");
      return;
    }
    let stop = false;
    setStatus("connecting");
    setBanner(null);
    sessionStorage.setItem(LAST_ROOM, activeCode);
    const unsub = subscribeRoom(
      activeCode,
      (next) => {
        if (stop) return;
        setRoom(next);
        setStatus(next ? "live" : "connecting");
      },
      (error) => {
        if (stop) return;
        setStatus("error");
        setBanner(explainSyncError(error));
      },
    );
    void commitRoom(activeCode, { type: "touch" })
      .then((result) => {
        if (stop) return;
        if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      })
      .catch((error: unknown) => {
        if (stop) return;
        setStatus("error");
        setBanner(explainSyncError(error));
      });
    const heartbeat = window.setInterval(() => {
      void commitRoom(activeCode, { type: "touch" }).catch(() => undefined);
    }, 4 * 60 * 1000);
    return () => {
      stop = true;
      unsub();
      window.clearInterval(heartbeat);
    };
  }, [activeCode, firebaseOn]);

  useEffect(() => {
    if (!room || !activeCode || !mySeat || !firebaseOn) return;
    if (isSoloDirty()) {
      if (pushed.current) return;
      pushed.current = true;
      const snapshot = loadSolo();
      const other = otherSeat(mySeat);
      setSoloDirty(false);
      void (async () => {
        try {
          await commitRoom(activeCode, {
            type: "replaceSeat",
            seat: mySeat,
            clientId,
            board: snapshot.board,
            helpOrder: snapshot.helpOrder,
          });
          if (
            snapshot.mateBoard.length + snapshot.mateHelpOrder.length > 0 &&
            !room.seats[other] &&
            room.boards[other].length === 0 &&
            room.helpOrders[other].length === 0
          ) {
            await commitRoom(activeCode, {
              type: "seedOpenSeat",
              seat: other,
              board: snapshot.mateBoard,
              helpOrder: snapshot.mateHelpOrder,
            });
          }
        } catch (error) {
          pushed.current = false;
          setSoloDirty(true);
          setBanner(explainSyncError(error));
        }
      })();
      return;
    }
    const next: SoloState = {
      board: room.boards[mySeat],
      helpOrder: room.helpOrders[mySeat],
      mateBoard: room.boards[otherSeat(mySeat)],
      mateHelpOrder: room.helpOrders[otherSeat(mySeat)],
    };
    saveSolo(next);
    setSolo(next);
  }, [room, activeCode, mySeat, clientId, firebaseOn]);

  function updateEdit(enabled: boolean) {
    setEditFlag(enabled);
    saveEditForTeammate(enabled);
    if (!enabled) setAddTarget("me");
  }

  function editSolo(updater: (current: SoloState) => SoloState) {
    const next = updater(loadSolo());
    saveSolo(next);
    setSoloDirty(true);
    setSolo(next);
  }

  const blockedReason = useMemo(() => {
    if (!room) {
      if (addTarget === "mate" && !editForTeammate) return "先打開「代隊友改」，先至可以加去隊友。";
      return null;
    }
    if (!mySeat) return "先撳「我係呢邊」，先至可以加英雄。";
    if (addTarget === "mate" && !editForTeammate) return "先打開「代隊友改」，先至可以加去隊友。";
    return null;
  }, [room, addTarget, editForTeammate, mySeat]);

  const columns = useMemo<SeatColumnModel[]>(() => {
    if (!room || !activeCode) {
      const mine: SeatColumnModel = {
        id: "solo-me",
        title: "我",
        subtitle: "單人，資料留喺呢部機",
        helpTitle: "我想隊友幫手",
        board: solo.board,
        helpOrder: solo.helpOrder,
        editable: true,
        showClaim: false,
        showRelease: false,
      };
      if (!editForTeammate && !showBothSeats) return [mine];
      return [
        mine,
        {
          id: "solo-mate",
          title: "隊友",
          subtitle: editForTeammate ? "只係呢部機，入房之後先同步" : "睇緊。要改先開「代隊友改」",
          helpTitle: "隊友想我幫手",
          board: solo.mateBoard,
          helpOrder: solo.mateHelpOrder,
          editable: editForTeammate,
          showClaim: false,
          showRelease: false,
        },
      ];
    }
    const order: SeatId[] = mySeat ? [mySeat, otherSeat(mySeat)] : ["A", "B"];
    return order.map((seat) => {
      const mine = mySeat === seat;
      const holder = room.seats[seat];
      const taken = Boolean(holder && holder !== clientId);
      let helpTitle = "呢邊想對方幫手";
      if (mine) helpTitle = "我想隊友幫手";
      else if (mySeat) helpTitle = "隊友想我幫手";
      return {
        id: `seat-${seat}`,
        title: mine ? "我" : mySeat ? "隊友" : seat === "A" ? "左邊" : "右邊",
        subtitle: mine ? "你坐咗呢邊" : taken ? "已有人" : "未入座",
        helpTitle,
        board: room.boards[seat],
        helpOrder: room.helpOrders[seat],
        editable: canEditSeat({ target: seat, mySeat, editForTeammate }),
        showClaim: !mySeat && !holder,
        showRelease: mine,
      };
    });
  }, [room, activeCode, solo, editForTeammate, showBothSeats, mySeat, clientId]);

  async function run(op: Parameters<typeof commitRoom>[1]) {
    if (!activeCode) return;
    try {
      const result = await commitRoom(activeCode, op);
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      if (!result.applied) setToast("改唔到，可能已滿或者呢個位有人");
    } catch (error) {
      setBanner(explainSyncError(error));
    }
  }

  function enterDraft() {
    const code = normalizeRoomCode(codeDraft);
    if (!code) {
      setBanner("請輸入 6 位數字密碼");
      return;
    }
    if (!firebaseOn) {
      setBanner("未設定 Firebase。單人模式可以用；要開房間請先抄 .env.example 做 .env.local。");
      return;
    }
    setBanner(null);
    navigate(`/r/${code}`);
  }

  async function randomRoom() {
    if (!firebaseOn) {
      setBanner("未設定 Firebase。單人模式可以用；要開房間請先抄 .env.example 做 .env.local。");
      return;
    }
    try {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const code = formatRoomCode();
        if (!(await roomIsActive(code))) {
          navigate(`/r/${code}`);
          return;
        }
      }
      navigate(`/r/${formatRoomCode()}`);
    } catch (error) {
      setBanner(explainSyncError(error));
    }
  }

  function leaveRoom() {
    sessionStorage.removeItem(LAST_ROOM);
    setActiveCode(null);
    setBanner(null);
    if (location.pathname !== "/") navigate("/");
  }

  async function copyLink() {
    if (!activeCode) return;
    const url = `${window.location.origin}/r/${activeCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setToast("已複製連結");
    } catch {
      setToast(url);
    }
  }

  async function claim(columnId: string) {
    const seat = columnSeat(columnId);
    if (!seat || !activeCode) return;
    const snapshot = loadSolo();
    setSoloDirty(false);
    pushed.current = true;
    try {
      const result = await commitRoom(activeCode, {
        type: "claim",
        seat,
        clientId,
        seed: { board: snapshot.board, helpOrder: snapshot.helpOrder },
        mateSeed: { board: snapshot.mateBoard, helpOrder: snapshot.mateHelpOrder },
      });
      if (!result.applied) {
        setToast("呢個位已經有人");
        return;
      }
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
    } catch (error) {
      pushed.current = false;
      setSoloDirty(true);
      setBanner(explainSyncError(error));
    }
  }

  async function releaseSeat() {
    if (!mySeat) return;
    await run({ type: "release", seat: mySeat, clientId });
  }

  function soloListKey(columnId: string, place: "board" | "help"): keyof SoloState | null {
    if (columnId === "solo-me") return place === "board" ? "board" : "helpOrder";
    if (columnId === "solo-mate") return place === "board" ? "mateBoard" : "mateHelpOrder";
    return null;
  }

  function columnFor(columnId: string) {
    return columns.find((column) => column.id === columnId) ?? null;
  }

  async function placeOnColumn(columnId: string, place: "board" | "help", champion: Champion) {
    const column = columnFor(columnId);
    if (!column?.editable) {
      setToast(!column || column.title !== "隊友" ? DENY_SEAT : DENY_MATE);
      return;
    }
    const unit: UnitRef = { iid: newIid(), championId: champion.id };
    const label = championName(champion);
    const placeLabel = place === "board" ? "棋盤" : "幫忙順序";
    const max = place === "board" ? MAX_BOARD : MAX_HELP;
    if (!room || !activeCode) {
      const key = soloListKey(columnId, place);
      if (!key) return;
      if (loadSolo()[key].length >= max) {
        setToast(place === "board" ? "棋盤最多 20 隻" : "幫忙順序最多 12 隻");
        return;
      }
      editSolo((state) => ({ ...state, [key]: [...state[key], unit] }));
      setToast(`已加 ${label} 去${placeLabel}`);
      return;
    }
    const seat = columnSeat(columnId);
    if (!seat) return;
    try {
      const result = await commitRoom(
        activeCode,
        place === "board" ? { type: "addBoard", seat, unit } : { type: "addHelp", seat, unit },
      );
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      else if (!result.applied) setToast(place === "board" ? "棋盤最多 20 隻" : "幫忙順序最多 12 隻");
      else setToast(`已加 ${label} 去${placeLabel}`);
    } catch (error) {
      setBanner(explainSyncError(error));
    }
  }

  async function addChampion(champion: Champion) {
    if (blockedReason) {
      setToast(blockedReason);
      return;
    }
    const columnId =
      !room || !activeCode
        ? addTarget === "mate"
          ? "solo-mate"
          : "solo-me"
        : mySeat
          ? `seat-${addTarget === "me" ? mySeat : otherSeat(mySeat)}`
          : null;
    if (!columnId) {
      setToast(DENY_SEAT);
      return;
    }
    await placeOnColumn(columnId, libraryMode, champion);
  }

  async function moveBoardUnit(fromId: string, toId: string, iid: string) {
    const from = columnFor(fromId);
    const to = columnFor(toId);
    if (!from?.editable || !to?.editable) {
      setToast(to?.title === "隊友" ? DENY_MATE : DENY_SEAT);
      return;
    }
    const found = from.board.find((unit) => unit.iid === iid);
    const champion = found ? CHAMPION_BY_ID.get(found.championId) : undefined;
    const name = champion ? championName(champion) : (found?.championId ?? "");
    if (!room || !activeCode) {
      const fromKey = soloListKey(fromId, "board");
      const toKey = soloListKey(toId, "board");
      if (!fromKey || !toKey) return;
      if (loadSolo()[toKey].length >= MAX_BOARD) {
        setToast("棋盤最多 20 隻");
        return;
      }
      editSolo((state) => {
        const unit = state[fromKey].find((item) => item.iid === iid);
        if (!unit) return state;
        return {
          ...state,
          [fromKey]: state[fromKey].filter((item) => item.iid !== iid),
          [toKey]: [...state[toKey], unit],
        };
      });
      setToast(name ? `已搬 ${name} 去${to.title}棋盤` : `已搬去${to.title}棋盤`);
      return;
    }
    const fromSeat = columnSeat(fromId);
    const toSeat = columnSeat(toId);
    if (!fromSeat || !toSeat) return;
    try {
      const result = await commitRoom(activeCode, { type: "moveBoard", from: fromSeat, to: toSeat, iid });
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      else if (!result.applied) setToast("棋盤最多 20 隻");
      else setToast(name ? `已搬 ${name} 去${to.title}棋盤` : `已搬去${to.title}棋盤`);
    } catch (error) {
      setBanner(explainSyncError(error));
    }
  }

  async function replaceLineup(columnId: string, place: "board" | "help", championIds: string[]) {
    const column = columnFor(columnId);
    if (!column?.editable) {
      setToast(column?.title === "隊友" || columnId === "solo-mate" ? DENY_MATE : DENY_SEAT);
      return false;
    }
    const max = place === "board" ? MAX_BOARD : MAX_HELP;
    if (championIds.length > max) {
      setToast(place === "board" ? "棋盤最多 20 隻" : "幫忙順序最多 12 隻");
      return false;
    }
    const units = championIds.map((championId) => ({ iid: newIid(), championId }));
    if (!room || !activeCode) {
      const key = soloListKey(columnId, place);
      if (!key) return false;
      editSolo((state) => ({ ...state, [key]: units }));
      return true;
    }
    const seat = columnSeat(columnId);
    if (!seat) return false;
    try {
      const result = await commitRoom(activeCode, { type: "replaceUnits", seat, place, units });
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      else if (!result.applied) setToast("換唔到");
      return result.applied && !result.reset;
    } catch (error) {
      setBanner(explainSyncError(error));
      return false;
    }
  }

  async function setCollabGroup(collabId: string | null) {
    if (!room || !activeCode) {
      saveCollab(collabId);
      setSoloCollab(collabId);
      return;
    }
    try {
      const result = await commitRoom(activeCode, { type: "setCollab", collabId });
      if (result.reset) setToast("呢組密碼閒置超過 6 小時，已開新一局");
      else if (!result.applied) setToast("記唔到呢組合作");
    } catch (error) {
      setBanner(explainSyncError(error));
    }
  }

  function handleDragDrop(item: DragItem, zone: DropZone | null) {
    const seats: SeatDropInfo[] = columns.map((column) => ({
      columnId: column.id,
      editable: column.editable,
      role: column.title === "我" ? "mine" : column.title === "隊友" ? "mate" : "open",
    }));
    const decision = decideDrop(item, zone, seats);
    if (decision.type === "ignore") return;
    if (decision.type === "deny") {
      setToast(decision.message);
      return;
    }
    if (decision.type === "add") {
      const champion = CHAMPION_BY_ID.get(item.championId);
      if (!champion) return;
      void placeOnColumn(decision.columnId, decision.place, champion);
      return;
    }
    if (decision.type === "remove") {
      void removeFrom(decision.columnId, "board", decision.iid);
      setToast(`已拖走 ${item.label}`);
      return;
    }
    void moveBoardUnit(decision.fromColumnId, decision.toColumnId, decision.iid);
  }

  async function removeFrom(columnId: string, kind: "board" | "help", iid: string) {
    if (columnId === "solo-me" || columnId === "solo-mate") {
      editSolo((state) => {
        if (columnId === "solo-mate" && kind === "board") {
          return { ...state, mateBoard: state.mateBoard.filter((unit) => unit.iid !== iid) };
        }
        if (columnId === "solo-mate") {
          return { ...state, mateHelpOrder: state.mateHelpOrder.filter((unit) => unit.iid !== iid) };
        }
        if (kind === "board") return { ...state, board: state.board.filter((unit) => unit.iid !== iid) };
        return { ...state, helpOrder: state.helpOrder.filter((unit) => unit.iid !== iid) };
      });
      return;
    }
    const seat = columnSeat(columnId);
    if (!seat) return;
    await run(kind === "board" ? { type: "removeBoard", seat, iid } : { type: "removeHelp", seat, iid });
  }

  async function reorderHelp(columnId: string, from: number, to: number) {
    if (columnId === "solo-me" || columnId === "solo-mate") {
      editSolo((state) => {
        const key = columnId === "solo-mate" ? "mateHelpOrder" : "helpOrder";
        const list = state[key];
        if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return state;
        const next = list.slice();
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return { ...state, [key]: next };
      });
      return;
    }
    const seat = columnSeat(columnId);
    if (!seat) return;
    await run({ type: "reorderHelp", seat, from, to });
  }

  const value: CompanionValue = {
    firebaseOn,
    status,
    banner,
    toast,
    roomCode: activeCode,
    editForTeammate,
    setEditForTeammate: updateEdit,
    libraryMode,
    setLibraryMode,
    addTarget,
    setAddTarget,
    codeDraft,
    setCodeDraft,
    columns,
    blockedReason,
    enterDraft,
    randomRoom,
    leaveRoom,
    copyLink,
    claim,
    releaseSeat,
    addChampion,
    removeBoard: (columnId, iid) => removeFrom(columnId, "board", iid),
    removeHelp: (columnId, iid) => removeFrom(columnId, "help", iid),
    reorderHelp,
    handleDragDrop,
    collabId: room && activeCode ? room.collabId : soloCollab,
    setCollabGroup,
    replaceLineup,
  };

  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
}

export function useCompanion(): CompanionValue {
  const value = useContext(CompanionContext);
  if (!value) throw new Error("useCompanion 必須喺 CompanionProvider 入面用");
  return value;
}
