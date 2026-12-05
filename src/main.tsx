import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./lib/i18n";
import { applyBranding } from "./config/branding";
import App from "./App.tsx";

// Single place that sets the document title, favicon and mobile browser colour.
applyBranding();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
