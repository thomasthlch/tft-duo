import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { CompanionProvider } from "./state/CompanionContext";
import { LayoutModeProvider } from "./state/LayoutModeContext";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("找不到 #root");

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <LayoutModeProvider>
        <CompanionProvider>
          <App />
        </CompanionProvider>
      </LayoutModeProvider>
    </BrowserRouter>
  </StrictMode>,
);
