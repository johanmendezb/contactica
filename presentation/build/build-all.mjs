// Usage: node build/build-all.mjs [--skip-diagrams]
// Renders diagrams, builds PPTX and PDF for es and en. PDF comes from an HTML twin (same coordinates) via headless Chromium.
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderDiagrams } from "./diagrams.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (...a) => execFileSync("node", a, { stdio: "inherit", cwd: root });
if (!process.argv.includes("--skip-diagrams")) renderDiagrams();
for (const [lang, file] of [["es", "contactica-modernizacion-es"], ["en", "contactica-modernization-en"]]) {
  run("build/build-deck.mjs", "--lang", lang);
  run("build/build-deck.mjs", "--lang", lang, "--html");
  run("build/html-to-pdf.mjs", join(root, `build/${file}.html`), join(root, `dist/${file}.pdf`), join(root, `build/thumbs-${lang}`));
}
