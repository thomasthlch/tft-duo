import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Disclaimer } from "./components/Disclaimer";
import { RoomBar } from "./components/RoomBar";
import type { LayoutMode } from "./lib/layoutMode";
import { CompanionPage } from "./pages/CompanionPage";
import { CompsPage } from "./pages/CompsPage";
import { LibraryPage } from "./pages/LibraryPage";
import { useCompanion } from "./state/CompanionContext";
import { useLayoutMode } from "./state/LayoutModeContext";

function LibraryRoute() {
  const { mode } = useLayoutMode();
  const app = useCompanion();
  if (mode === "onepage") {
    return <Navigate to={app.roomCode ? `/r/${app.roomCode}` : "/"} replace />;
  }
  return <LibraryPage />;
}

function MainNav({ mode }: { mode: LayoutMode }) {
  const app = useCompanion();
  const location = useLocation();
  const boardTo = app.roomCode ? `/r/${app.roomCode}` : "/";
  const boardActive = location.pathname === "/" || location.pathname.startsWith("/r/");

  if (mode === "onepage") {
    return (
      <nav className="bottom-nav" aria-label="主要">
        <NavLink to={boardTo} className={boardActive ? "active" : undefined}>
          棋盤
        </NavLink>
        <NavLink to="/comps">陣容</NavLink>
      </nav>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="主要">
      <NavLink to={boardTo} className={boardActive ? "active" : undefined}>
        棋盤
      </NavLink>
      <NavLink to="/library">英雄</NavLink>
      <NavLink to="/comps">陣容</NavLink>
    </nav>
  );
}

function LayoutSwitch() {
  const { mode, choose } = useLayoutMode();
  return (
    <div className="layout-bar">
      <span className="layout-bar-label" id="layout-mode-label">
        版面
      </span>
      <div className="layout-bar-options" role="group" aria-labelledby="layout-mode-label">
        <button type="button" aria-pressed={mode === "tabs"} onClick={() => choose("tabs")}>
          分頁
        </button>
        <button type="button" aria-pressed={mode === "onepage"} onClick={() => choose("onepage")}>
          一頁睇哂
        </button>
      </div>
    </div>
  );
}

function Shell() {
  const app = useCompanion();
  const { mode } = useLayoutMode();

  return (
    <div className={`app-shell layout-${mode}`} data-layout={mode}>
      <RoomBar />
      <header className="topbar">
        <div>
          <p className="eyebrow">手機或第二螢幕</p>
          <h1>雙人戰棋幫手</h1>
        </div>
        <LayoutSwitch />
      </header>
      <details className="fold">
        <summary>Riot 免責聲明</summary>
        <Disclaimer />
      </details>
      {app.banner ? (
        <details className="fold">
          <summary>有提示</summary>
          <p className="banner" role="status">
            {app.banner}
          </p>
        </details>
      ) : null}
      {app.toast ? (
        <p className="toast" role="status">
          {app.toast}
        </p>
      ) : null}
      <main>
        <Routes>
          <Route path="/" element={<CompanionPage />} />
          <Route path="/r/:code" element={<CompanionPage />} />
          <Route path="/library" element={<LibraryRoute />} />
          <Route path="/comps" element={<CompsPage />} />
          <Route path="*" element={<CompanionPage />} />
        </Routes>
      </main>
      <MainNav mode={mode} />
    </div>
  );
}

export function App() {
  return <Shell />;
}
