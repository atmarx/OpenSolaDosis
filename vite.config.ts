import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { resolve } from "path";
import meta from "./meta.json" with { type: "json" };

export default defineConfig({
  plugins: [
    preact(),
    {
      name: "html-meta",
      transformIndexHtml(html) {
        return html.replace(/<title>.*?<\/title>/, `<title>${meta.appName}</title>`);
      },
    },
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "src"),
    },
  },
});
