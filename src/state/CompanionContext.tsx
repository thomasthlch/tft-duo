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
import { championName, type Champion } from "../data/champions";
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
  loadEditForTeammate,
  loadSolo,
  newIid,
  saveEditForTeammate,
  saveSolo,
  setSoloDirty,
  type SoloState,
} from "../lib/solo";
import type { SeatColumnModel } from "../components/SeatColumn";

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

  function targetList(current: SoloState, target: AddTarget, mode: LibraryMode): UnitRef[] {
    if (target === "mate") return mode === "board" ? current.mateBoard : current.mateHelpOrder;
    return mode === "board" ? current.board : current.helpOrder;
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
      if (!editForTeammate) return [mine];
      return [
        mine,
        {
          id: "solo-mate",
          title: "隊友",
          subtitle: "只係呢部機，入房之後先同步",
          helpTitle: "隊友想我幫手",
          board: solo.mateBoard,
          helpOrder: solo.mateHelpOrder,
          editable: true,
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
  }, [room, activeCode, solo, editForTeammate, mySeat, clientId]);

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

  async function addChampion(champion: Champion) {
    if (blockedReason) {
      setToast(blockedReason);
      return;
    }
    const unit: UnitRef = { iid: newIid(), championId: champion.id };
    const label = championName(champion);
    const place = libraryMode === "board" ? "棋盤" : "幫忙順序";
    if (!room || !activeCode) {
      const max = libraryMode === "board" ? MAX_BOARD : MAX_HELP;
      const current = loadSolo();
      if (targetList(current, addTarget, libraryMode).length >= max) {
        setToast(libraryMode === "board" ? "棋盤最多 20 隻" : "幫忙順序最多 12 隻");
        return;
      }
      editSolo((state) => {
        if (addTarget === "mate" && libraryMode === "board") {
          return { ...state, mateBoard: [...state.mateBoard, unit] };
        }
        if (addTarget === "mate") return { ...state, mateHelpOrder: [...state.mateHelpOrder, unit] };
        if (libraryMode === "board") return { ...state, board: [...state.board, unit] };
        return { ...state, helpOrder: [...state.helpOrder, unit] };
      });
      setToast(`已加 ${label} 去${place}`);
      return;
    }
    const seat = addTarget === "me" ? mySeat : mySeat ? otherSeat(mySeat) : null;
    if (!seat) return;
    try {
      const result = await commitRoom(
        activeCode,
        libraryMode === "board"
          ? { type: "addBoard", seat, unit }
          : { type: "addHelp", seat, unit },
      );
      if (!result.applied) {
        setToast(libraryMode === "board" ? "棋盤最多 20 隻" : "幫忙順序最多 12 隻");
        return;
      }
      setToast(`已加 ${label} 去${place}`);
    } catch (error) {
      setBanner(explainSyncError(error));
    }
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
  };

  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
}

export function useCompanion(): CompanionValue {
  const value = useContext(CompanionContext);
  if (!value) throw new Error("useCompanion 必須喺 CompanionProvider 入面用");
  return value;
}
