import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Firestore,
  type Timestamp,
} from "firebase/firestore";
import { isCollabRoomId, isRoomActive, reduceRoom, type Room, type RoomOp, type UnitRef } from "./room";

const ROOT = "tft_duo";
const STATE_DOC = "state";
const ROOMS = "rooms";

export function usingEmulator(): boolean {
  return import.meta.env.VITE_FIREBASE_USE_EMULATOR === "true";
}

export function firebaseReady(): boolean {
  return Boolean(import.meta.env.VITE_FIREBASE_API_KEY) || usingEmulator();
}

interface FirebaseGlobal {
  __tftDuoApp?: FirebaseApp;
  __tftDuoDb?: Firestore;
  __tftDuoEmulator?: boolean;
}

function globals(): FirebaseGlobal {
  return globalThis as FirebaseGlobal;
}

export function getDb(): Firestore {
  if (!firebaseReady()) {
    throw new Error("firebase-not-configured");
  }
  const bag = globals();
  if (bag.__tftDuoDb) return bag.__tftDuoDb;
  const app =
    bag.__tftDuoApp ??
    initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "demo-api-key",
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mrli-thlch.firebaseapp.com",
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mrli-thlch",
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mrli-thlch.firebasestorage.app",
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "000000000000",
      appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:000000000000:web:tftduo",
    });
  bag.__tftDuoApp = app;
  const db = getFirestore(app);
  if (usingEmulator() && !bag.__tftDuoEmulator) {
    const host = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST || "127.0.0.1";
    const port = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || "8080");
    connectFirestoreEmulator(db, host, port);
    bag.__tftDuoEmulator = true;
  }
  bag.__tftDuoDb = db;
  return db;
}

function roomRef(code: string) {
  return doc(getDb(), ROOT, STATE_DOC, ROOMS, code);
}

function millis(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value) {
    return (value as Timestamp).toMillis();
  }
  return typeof value === "number" ? value : Date.now();
}

function readUnits(value: unknown): UnitRef[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.iid !== "string" || typeof record.championId !== "string") return [];
    return [{ iid: record.iid, championId: record.championId }];
  });
}

function fromDoc(data: Record<string, unknown>, code: string): Room {
  const seats = (data.seats ?? {}) as Record<string, { clientId?: string | null }>;
  const boards = (data.boards ?? {}) as Record<string, unknown>;
  const helpOrders = (data.helpOrders ?? {}) as Record<string, unknown>;
  return {
    code,
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
    seats: {
      A: seats.A?.clientId ?? null,
      B: seats.B?.clientId ?? null,
    },
    boards: { A: readUnits(boards.A), B: readUnits(boards.B) },
    helpOrders: { A: readUnits(helpOrders.A), B: readUnits(helpOrders.B) },
    collabId: isCollabRoomId(typeof data.collabId === "string" ? data.collabId : null)
      ? (data.collabId as string)
      : null,
  };
}

export function subscribeRoom(
  code: string,
  onRoom: (room: Room | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    roomRef(code),
    (snap) => {
      onRoom(snap.exists() ? fromDoc(snap.data() as Record<string, unknown>, code) : null);
    },
    (error) => onError(error),
  );
}

export async function roomIsActive(code: string, now = Date.now()): Promise<boolean> {
  const snap = await getDoc(roomRef(code));
  if (!snap.exists()) return false;
  const data = snap.data() as Record<string, unknown>;
  return isRoomActive(millis(data.updatedAt), now);
}

export async function commitRoom(code: string, op: RoomOp, now = Date.now()) {
  const ref = roomRef(code);
  return runTransaction(getDb(), async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.exists() ? fromDoc(snap.data() as Record<string, unknown>, code) : null;
    const result = reduceRoom(existing, code, op, now);
    tx.set(ref, {
      code,
      createdAt: snap.exists() ? snap.get("createdAt") : serverTimestamp(),
      updatedAt: serverTimestamp(),
      seats: {
        A: { clientId: result.room.seats.A },
        B: { clientId: result.room.seats.B },
      },
      boards: result.room.boards,
      helpOrders: result.room.helpOrders,
      collabId: result.room.collabId,
    });
    return result;
  });
}

export function explainSyncError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("firebase-not-configured")) {
    return "未設定 Firebase。單人模式可以用；要開房間請先抄 .env.example 做 .env.local。";
  }
  if (/permission|PERMISSION_DENIED/i.test(message)) {
    return "房間同步被拒絕。請確認 mrli-thlch 已合併 tft_duo 規則，而且冇覆蓋其他應用嘅規則。";
  }
  if (/unavailable|offline|Failed to get document/i.test(message)) {
    return "連唔到 Firestore。檢查網絡，或者本地模擬器有冇開住。";
  }
  return "同步失敗，請再試一次。";
}
