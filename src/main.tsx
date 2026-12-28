import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-serif-display";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-ethiopic";
import "@fontsource/dancing-script/600.css";
import "./index.css";
import App from "./App";
import { DataProvider } from "./store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DataProvider>
      <App />
    </DataProvider>
  </StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((reg) => {
      // check for a new version whenever the app comes back to the screen
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update().catch(() => {}));
    }).catch(() => {});
  });
}
