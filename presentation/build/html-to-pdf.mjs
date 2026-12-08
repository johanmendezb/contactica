// Usage: node build/html-to-pdf.mjs in.html out.pdf [thumbsDir]
import { chromium } from "playwright-core";
import { homedir } from "node:os";
import { mkdirSync } from "node:fs";
const [html, pdf, thumbs] = process.argv.slice(2);
const exe = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto("file://" + html);
await p.waitForLoadState("load");
await p.pdf({ path: pdf, width: "1920px", height: "1080px", printBackground: true });
if (thumbs) {
  mkdirSync(thumbs, { recursive: true });
  const n = await p.locator(".slide").count();
  for (let i = 0; i < n; i++) await p.locator(".slide").nth(i).screenshot({ path: `${thumbs}/s${String(i + 1).padStart(2, "0")}.png` });
}
await b.close();
