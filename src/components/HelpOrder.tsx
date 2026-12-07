import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CHAMPION_BY_ID } from "../data/champions";
import type { UnitRef } from "../lib/room";
import { UnitIcon, unitLabel } from "./UnitIcon";

export function HelpOrder({
  units,
  editable,
  onRemove,
  onReorder,
}: {
  units: UnitRef[];
  editable: boolean;
  onRemove: (iid: string) => void;
  onReorder: (from: number, to: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  if (units.length === 0) {
    return <p className="empty-copy">未有幫忙順序。撳「加到幫忙順序」，或者拖一隻落呢度。</p>;
  }

  function indexAt(clientY: number, fallback: number): number {
    const nodes = listRef.current?.querySelectorAll<HTMLElement>("[data-idx]");
    if (!nodes || nodes.length === 0) return fallback;
    for (let index = 0; index < nodes.length; index += 1) {
      const rect = nodes[index].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return index;
    }
    return nodes.length - 1;
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, index: number) {
    if (!editable) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setDragOver(index);
    const move = (ev: PointerEvent) => {
      setDragOver(indexAt(ev.clientY, index));
    };
    const end = (ev: PointerEvent) => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      const over = indexAt(ev.clientY, index);
      setDragOver(null);
      if (over !== index) onReorder(index, over);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  return (
    <ol className="help-list" ref={listRef}>
      {units.map((unit, index) => {
        const champion = CHAMPION_BY_ID.get(unit.championId);
        const label = unitLabel(champion, unit.championId);
        return (
          <li key={unit.iid} data-idx={index} className={dragOver === index ? "is-drop" : undefined}>
            <span className="help-rank" aria-hidden="true">
              {index + 1}
            </span>
            <span className="portrait-stack">
              <span className="portrait">
                <UnitIcon champion={champion} size={40} />
                {editable ? (
                  <button
                    type="button"
                    className="remove-x"
                    aria-label={`移除幫忙 ${label}`}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.preventDefault();
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemove(unit.iid);
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </span>
              {editable ? (
                <button
                  type="button"
                  className="drag-handle"
                  aria-label={`拖曳 ${label} 改次序`}
                  onPointerDown={(event) => startDrag(event, index)}
                >
                  ⋮⋮
                </button>
              ) : null}
            </span>
            <div className="help-main">
              <span>{label}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
