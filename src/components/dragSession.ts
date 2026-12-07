import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { decideDrop, type DragItem, type DropZone, type SeatDropInfo } from "../lib/boardDrop";

export interface DragSession extends DragItem {
  icon: string | null;
}

export interface DragFeedback {
  accept: "ok" | "no" | "remove" | "idle";
  hint: string;
}

interface DragBridge {
  seats: () => SeatDropInfo[];
  onDrop: (item: DragItem, zone: DropZone | null) => void;
}

const HOLD_MS = 240;
const MOVE_START = 8;
const TOUCH_CANCEL = 14;

let bridge: DragBridge | null = null;
let activePointer: number | null = null;
let ghost: HTMLDivElement | null = null;
let highlighted: HTMLElement | null = null;

export function setDragBridge(next: DragBridge | null): void {
  bridge = next;
}

export function trackDrag(event: ReactPointerEvent<HTMLElement>, create: () => DragSession): void {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  if (activePointer !== null) return;
  const el = event.currentTarget;
  const pointerId = event.pointerId;
  const pointerType = event.pointerType;
  const startX = event.clientX;
  const startY = event.clientY;
  let lastX = startX;
  let lastY = startY;
  let dragging = false;
  let moved = false;
  let session: DragSession | null = null;
  activePointer = pointerId;

  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
    if (!dragging) {
      if (pointerType === "touch") {
        if (dist > TOUCH_CANCEL) {
          suppressNextClick(el);
          cleanup(false);
        }
        return;
      }
      if (dist < MOVE_START) return;
      begin(ev.clientX, ev.clientY);
      moved = true;
      return;
    }
    moved = dist > MOVE_START;
    ev.preventDefault();
    placeGhost(ev.clientX, ev.clientY);
    paint(ev.clientX, ev.clientY);
  };

  const onUp = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    const finished = dragging && moved && session;
    const zone = finished ? zoneAt(ev.clientX, ev.clientY) : null;
    const item = session;
    cleanup(!finished);
    if (finished && item) bridge?.onDrop(item, zone);
  };

  const onCancel = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    cleanup(true);
  };

  function begin(x: number, y: number) {
    if (dragging) return;
    session = create();
    dragging = true;
    suppressNextClick(el);
    el.classList.add("is-drag-source");
    document.body.classList.add("is-board-drag");
    showGhost(session, x, y);
    paint(x, y);
  }

  const hold =
    pointerType === "touch"
      ? window.setTimeout(() => {
          if (activePointer === pointerId) begin(lastX, lastY);
        }, HOLD_MS)
      : 0;

  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);

  function cleanup(restoreClick: boolean) {
    window.clearTimeout(hold);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    if (restoreClick) delete el.dataset.suppressClick;
    el.classList.remove("is-drag-source");
    document.body.classList.remove("is-board-drag");
    clearHighlight();
    hideGhost();
    if (activePointer === pointerId) activePointer = null;
  }
}

export function consumeSuppressedClick(event: ReactMouseEvent<HTMLElement>): boolean {
  if (event.currentTarget.dataset.suppressClick !== "1") return false;
  delete event.currentTarget.dataset.suppressClick;
  event.preventDefault();
  return true;
}

function suppressNextClick(el: HTMLElement) {
  el.dataset.suppressClick = "1";
  window.setTimeout(() => {
    if (el.dataset.suppressClick === "1") delete el.dataset.suppressClick;
  }, 400);
}

function zoneAt(x: number, y: number): DropZone | null {
  const node = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
  if (!node) return null;
  const kind = node.dataset.drop;
  const columnId = node.dataset.column;
  if ((kind !== "board" && kind !== "help") || !columnId) return null;
  return { kind, columnId, editable: node.dataset.editable === "1" };
}

function paint(x: number, y: number) {
  if (!ghost) return;
  const zoneNode = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]") ?? null;
  const zone = zoneAt(x, y);
  const item = ghost.dataset.kind === "board" || ghost.dataset.kind === "library" ? readGhostItem() : null;
  const feedback = item && bridge ? feedbackFor(item, zone) : { accept: "idle" as const, hint: "" };
  setHighlight(zoneNode, feedback.accept);
  ghost.classList.toggle("is-ok", feedback.accept === "ok");
  ghost.classList.toggle("is-no", feedback.accept === "no");
  ghost.classList.toggle("is-remove", feedback.accept === "remove");
  const hint = ghost.querySelector("small");
  if (hint) hint.textContent = feedback.hint;
}

function readGhostItem(): DragItem {
  return {
    kind: ghost?.dataset.kind === "board" ? "board" : "library",
    championId: ghost?.dataset.championId ?? "",
    label: ghost?.dataset.label ?? "",
    columnId: ghost?.dataset.columnId || undefined,
    iid: ghost?.dataset.iid || undefined,
  };
}

function feedbackFor(item: DragItem, zone: DropZone | null): DragFeedback {
  const decision = decideDrop(item, zone, bridge?.seats() ?? []);
  if (decision.type === "add") {
    return { accept: "ok", hint: decision.place === "board" ? "放低加落棋盤" : "放低加落幫忙順序" };
  }
  if (decision.type === "move") return { accept: "ok", hint: "放低搬過去" };
  if (decision.type === "remove") return { accept: "remove", hint: "放低移除" };
  if (decision.type === "deny") return { accept: "no", hint: decision.message };
  return { accept: "idle", hint: "" };
}

function showGhost(session: DragSession, x: number, y: number) {
  hideGhost();
  const node = document.createElement("div");
  node.className = "drag-ghost";
  node.style.pointerEvents = "none";
  node.dataset.kind = session.kind;
  node.dataset.championId = session.championId;
  node.dataset.label = session.label;
  if (session.columnId) node.dataset.columnId = session.columnId;
  if (session.iid) node.dataset.iid = session.iid;
  if (session.icon) {
    const img = document.createElement("img");
    img.src = session.icon;
    img.alt = "";
    node.appendChild(img);
  }
  const name = document.createElement("span");
  name.textContent = session.label;
  node.appendChild(name);
  const hint = document.createElement("small");
  node.appendChild(hint);
  document.body.appendChild(node);
  ghost = node;
  placeGhost(x, y);
}

function placeGhost(x: number, y: number) {
  if (!ghost) return;
  ghost.style.left = `${x}px`;
  ghost.style.top = `${y}px`;
}

function hideGhost() {
  ghost?.remove();
  ghost = null;
}

function setHighlight(zone: HTMLElement | null, accept: DragFeedback["accept"]) {
  if (highlighted && highlighted !== zone) {
    highlighted.classList.remove("is-drop-ok", "is-drop-no");
  }
  highlighted = zone;
  if (!zone) return;
  zone.classList.toggle("is-drop-ok", accept === "ok");
  zone.classList.toggle("is-drop-no", accept === "no");
}

function clearHighlight() {
  highlighted?.classList.remove("is-drop-ok", "is-drop-no");
  highlighted = null;
}
