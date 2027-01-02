import { AccessGate } from "../features/control/AccessGate";
import "@radix-ui/themes/styles.css";
import "./app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ToastProvider } from "../shared/components/Toast";
import { ThemeProvider } from "../shared/theme/ThemeProvider";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AccessGate>
          <App />
        </AccessGate>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
