import { render } from "preact";
import { App } from "./ui/App";
import "./fonts.css";
import "./global.css";

// Apply initial theme before first paint
const stored = localStorage.getItem("dmtp-settings");
const theme = stored ? JSON.parse(stored).theme : "system";
const resolved =
  theme === "system"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : theme;
document.documentElement.setAttribute("data-theme", resolved);

render(<App />, document.getElementById("app")!);
