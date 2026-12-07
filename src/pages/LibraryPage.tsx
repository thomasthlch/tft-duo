import { ChampionLibrary } from "../components/ChampionLibrary";
import { SET_META } from "../data/champions";
import { useCompanion } from "../state/CompanionContext";

export function LibraryPage() {
  const app = useCompanion();
  return (
    <div className="page">
      <ChampionLibrary
        mode={app.libraryMode}
        onMode={app.setLibraryMode}
        addTarget={app.addTarget}
        onAddTarget={app.setAddTarget}
        showTarget={app.editForTeammate}
        blockedReason={app.blockedReason}
        onAdd={(champion) => void app.addChampion(champion)}
      />
      <p className="source-note">
        英雄名同圖示來自 Riot Data Dragon {SET_META.ddragonVersion}（{SET_META.locale}）。
        {SET_META.localeNote}
      </p>
    </div>
  );
}
