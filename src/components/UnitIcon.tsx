import { useState } from "react";
import { championName, iconUrl, type Champion } from "../data/champions";

export function UnitIcon({
  champion,
  size,
}: {
  champion: Champion | undefined;
  size: number;
}) {
  const [failed, setFailed] = useState(false);
  if (!champion || failed) {
    return (
      <span className="icon-fallback" style={{ width: size, height: size }} aria-hidden="true">
        {champion?.nameZh.slice(0, 1) ?? "?"}
      </span>
    );
  }
  return (
    <img
      className="unit-icon"
      src={iconUrl(champion)}
      alt=""
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

export function unitLabel(champion: Champion | undefined, championId: string): string {
  return champion ? championName(champion) : championId;
}
