import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Notebook } from "./scrapbook/Notebook";
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/scrapbook.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Notebook />
  </StrictMode>,
);
