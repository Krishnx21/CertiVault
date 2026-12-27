import { AppErrorBoundary } from "./components/AppErrorBoundary.js";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.js";
import "./styles.css";
import "./workspace.css";
import "./design.css";


const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

document.documentElement.dataset.theme = localStorage.getItem("theme") === "dark" ? "dark" : "light";

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </StrictMode>,
);
