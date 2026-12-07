import { CompList, snapshotWhen } from "../components/CompList";
import { COMP_META } from "../data/comps";

export function CompsPage() {
  return (
    <div className="page comps-page">
      <header className="page-intro">
        <h2>熱門陣容</h2>
        <p>
          {COMP_META.credit}版本 {COMP_META.gameVersion}，快照時間 {snapshotWhen()}。{COMP_META.statsNote}
        </p>
        <p>
          <a href={COMP_META.source} target="_blank" rel="noreferrer">
            來源：{COMP_META.sourceName} 陣容榜
          </a>
        </p>
      </header>
      <CompList />
    </div>
  );
}
