import { render } from "preact";
import { App } from "./ui/App";
import "./fonts.css";
import "./global.css";

// Apply initial theme before first paint
// A corrupted or hand-edited value must not white-screen the app.
let theme = "system";
try {
  const stored = localStorage.getItem("dmtp-settings");
  if (stored) theme = JSON.parse(stored).theme ?? "system";
} catch {
  /* fall back to system */
}
const resolved =
  theme === "system"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : theme;
document.documentElement.setAttribute("data-theme", resolved);

render(<App />, document.getElementById("app")!);
