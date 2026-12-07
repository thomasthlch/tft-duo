import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Disclaimer } from "./components/Disclaimer";
import { CompanionPage } from "./pages/CompanionPage";
import { CompsPage } from "./pages/CompsPage";
import { LibraryPage } from "./pages/LibraryPage";
import { useCompanion } from "./state/CompanionContext";

function Shell() {
  const app = useCompanion();
  const location = useLocation();
  const boardTo = app.roomCode ? `/r/${app.roomCode}` : "/";
  const boardActive = location.pathname === "/" || location.pathname.startsWith("/r/");

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">手機或第二螢幕</p>
          <h1>雙人戰棋幫手</h1>
        </div>
        <p className="top-note">唔會讀取遊戲，只顯示你自己撳低嘅卡。</p>
      </header>
      <Disclaimer />
      {app.toast ? (
        <p className="toast" role="status">
          {app.toast}
        </p>
      ) : null}
      <main>
        <Routes>
          <Route path="/" element={<CompanionPage />} />
          <Route path="/r/:code" element={<CompanionPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/comps" element={<CompsPage />} />
          <Route path="*" element={<CompanionPage />} />
        </Routes>
      </main>
      <nav className="bottom-nav" aria-label="主要">
        <NavLink to={boardTo} className={boardActive ? "active" : undefined}>
          棋盤
        </NavLink>
        <NavLink to="/library">英雄</NavLink>
        <NavLink to="/comps">陣容</NavLink>
      </nav>
    </div>
  );
}

export function App() {
  return <Shell />;
}
