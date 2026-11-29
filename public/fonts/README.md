# Fonts

Self-hosted so the page makes no third-party requests.  Each face is the
**latin** subset, woff2 only, taken unmodified from the
[Fontsource](https://fontsource.org) npm packages (v5.3.0).

| Family | Faces | Source package | License |
|---|---|---|---|
| Outfit | 300, 500, 600 | `@fontsource/outfit@5.3.0` | SIL OFL 1.1, [outfit-OFL.txt](outfit-OFL.txt) |
| IBM Plex Sans | 400, 400 italic, 500, 600 | `@fontsource/ibm-plex-sans@5.3.0` | SIL OFL 1.1, [ibm-plex-sans-OFL.txt](ibm-plex-sans-OFL.txt) |
| IBM Plex Mono | 400, 500 | `@fontsource/ibm-plex-mono@5.3.0` | SIL OFL 1.1, [ibm-plex-mono-OFL.txt](ibm-plex-mono-OFL.txt) |

The `@font-face` rules live in `src/fonts.css`.  That list is every face the
CSS uses: a headless click-through of every screen agreed with a static read
of the stylesheets.  If you add a new weight or style to the CSS, add the face
here too, or the browser will fake it.

To refresh: `npm pack @fontsource/<family>`, then copy
`files/<family>-latin-<weight>-<style>.woff2` and `LICENSE` into this folder.
