// Usage: node build/build-deck.mjs --lang es|en  -> dist/<file>.pptx
import pptxgen from "pptxgenjs";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { S } from "./content.mjs";
import { HtmlPres } from "./html-backend.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lang = process.argv.includes("--lang") ? process.argv[process.argv.indexOf("--lang") + 1] : "es";
if (!S[lang]) throw new Error("--lang es|en");
const T = S[lang];

const C = { navy: "0B3C4F", teal: "0B5A73", tint: "E6F0F4", line: "C9D6DC", text: "1F2D36", muted: "5B6B75", white: "FFFFFF",
  warn: "C2410C", warnTint: "FDEBDD", amber: "B7791F", amberTint: "FFF4D6", grey: "F1F3F5", greyLine: "8795A1" };
const FONT = "Arial";
const HTML = process.argv.includes("--html");
const W = 13.333, H = 7.5, MX = 0.6, CW = W - 2 * MX;

// ---- parse markdown ----
function parseDeck(file) {
  const md = readFileSync(file, "utf8");
  const body = md.split(/^## (?:Resumen de tiempos|Time summary)/m)[0];
  const parts = body.split(/^## (\d+)\. /m).slice(1);
  const slides = [];
  for (let i = 0; i < parts.length; i += 2) {
    const chunk = parts[i + 1];
    const title = chunk.split("\n")[0].trim();
    const on = (chunk.split("**On-slide text**")[1] || "").split("**Visual**")[0];
    const bullets = on.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim());
    const notes = (chunk.split("**Speaker notes**")[1] || "").split("**Timing:**")[0].trim();
    const timing = (chunk.match(/\*\*Timing:\*\*\s*(.*)/) || [])[1] || "";
    const transition = (chunk.match(/\*\*Transition:\*\*\s*(.*)/) || [])[1] || "";
    slides.push({ title, bullets, notes, timing, transition });
  }
  return slides;
}
const D = parseDeck(join(root, `deck.${lang}.md`));
if (D.length !== 12) throw new Error("expected 12 slides, got " + D.length);

// ---- helpers ----
function pngSize(p) {
  const b = readFileSync(p);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
const asset = (n) => join(root, "assets", `${n}.${lang}.png`);
function fitImage(s, name, x, y, w, h, opts = {}) {
  const p = asset(name);
  const { w: pw, h: ph } = pngSize(p);
  const r = Math.min(w / pw, h / ph);
  const iw = pw * r, ih = ph * r;
  const ix = opts.left ? x : x + (w - iw) / 2;
  const iy = opts.top ? y : y + (h - ih) / 2;
  s.addImage({ path: p, x: ix, y: iy, w: iw, h: ih, altText: opts.alt || name });
  return { x: ix, y: iy, w: iw, h: ih };
}
const txt = (s, text, o) => s.addText(text, { fontFace: FONT, color: C.text, margin: 0, isTextBox: true, valign: "top", ...o });
function title(s, text, dark = false) {
  txt(s, text, { x: MX, y: 0.45, w: CW, h: 1.1, fontSize: 30, bold: true, color: dark ? C.white : C.navy, valign: "top", fit: "none" });
}
function chip(s, text, x, y, w, h, o = {}) {
  s.addShape("roundRect", { x, y, w, h, rectRadius: 0.08, fill: { color: o.fill || C.tint }, line: { color: o.line || C.teal, width: 1 } });
  txt(s, text, { x: x + 0.08, y, w: w - 0.16, h, fontSize: o.size || 14, color: o.color || C.navy, bold: o.bold ?? true, align: o.align || "center", valign: "middle" });
}
function badge(s, n, x, y, d = 0.42, fill = C.teal) {
  s.addShape("ellipse", { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 } });
  txt(s, String(n), { x, y, w: d, h: d, fontSize: 15, bold: true, color: C.white, align: "center", valign: "middle" });
}
function takeawaysRow(s, items, y, h = 1.0) {
  const n = items.length, gap = 0.35, w = (CW - gap * (n - 1)) / n;
  items.forEach((t, i) => {
    const x = MX + i * (w + gap);
    badge(s, i + 1, x, y + 0.02);
    txt(s, t, { x: x + 0.55, y, w: w - 0.55, h, fontSize: 14, color: C.text });
  });
}
function takeawaysCol(s, items, x, y, w, gapH = 1.5) {
  items.forEach((t, i) => {
    badge(s, i + 1, x, y + i * gapH + 0.02);
    txt(s, t, { x: x + 0.6, y: y + i * gapH, w: w - 0.6, h: gapH - 0.15, fontSize: 16, color: C.text });
  });
}
function label(s, text, x, y, w, color = C.muted) {
  txt(s, text.toUpperCase(), { x, y, w, h: 0.3, fontSize: 11, bold: true, color, charSpacing: 1 });
}
function arrow(s, x, y, w) {
  s.addShape("line", { x, y, w, h: 0, line: { color: C.muted, width: 1.5, endArrowType: "triangle" } });
}

// ---- presentation ----
const pres = HTML ? new HtmlPres() : new pptxgen();
if (!HTML) { pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT }; }
if (!HTML) pres.title = lang === "es" ? "Contactica: modernización de la plataforma web" : "Contactica: web platform modernization";
if (!HTML) pres.author = "Contactica";
pres.defineSlideMaster({
  title: "CONTENT", background: { color: C.white },
  objects: [
    { text: { text: T.footer, options: { x: MX, y: 7.0, w: 6, h: 0.3, fontFace: FONT, fontSize: 11, color: C.muted, margin: 0 } } },
  ],
  slideNumber: { x: W - MX - 1, y: 7.0, w: 1, h: 0.3, fontFace: FONT, fontSize: 11, color: C.muted, align: "right" },
});
pres.defineSlideMaster({
  title: "COVER", background: { color: C.navy },
  objects: [{ text: { text: T.footer, options: { x: MX, y: 7.0, w: 6, h: 0.3, fontFace: FONT, fontSize: 11, color: "A9C3CE", margin: 0 } } }],
});

function newSlide(i, master = "CONTENT") {
  const s = pres.addSlide({ masterName: master });
  const d = D[i];
  s.addNotes([d.notes, d.transition ? (lang === "es" ? "Transición: " : "Transition: ") + d.transition : "", d.timing ? (lang === "es" ? "Tiempo: " : "Timing: ") + d.timing : ""].filter(Boolean).join("\n\n"));
  return s;
}

// 1 cover
{
  const s = newSlide(0, "COVER"), d = D[0], c = T.cover;
  txt(s, c.kicker.toUpperCase(), { x: MX, y: 0.7, w: 9, h: 0.35, fontSize: 14, bold: true, color: "8EC5D6", charSpacing: 2 });
  txt(s, d.title, { x: MX, y: 1.25, w: 10.8, h: 1.9, fontSize: 44, bold: true, color: C.white });
  txt(s, d.bullets.slice(0, 2).map((t, i) => ({ text: t, options: { breakLine: i < 1 } })), { x: MX, y: 3.3, w: 9.6, h: 1.0, fontSize: 18, color: "D5E6EC", paraSpaceAfter: 6 });
  txt(s, c.presenter, { x: MX, y: 4.4, w: 9, h: 0.4, fontSize: 20, bold: true, color: C.white });
  // agenda chain
  const n = c.chain.length, gap = 0.12, bw = (CW - gap * (n - 1)) / n, y = 5.1;
  s.addShape("line", { x: MX + 0.2, y: y + 0.25, w: CW - 0.4, h: 0, line: { color: "3F7C93", width: 2 } });
  c.chain.forEach((t, i) => {
    const x = MX + i * (bw + gap);
    const live = i === 3;
    s.addShape("ellipse", { x: x, y: y, w: 0.5, h: 0.5, fill: { color: live ? C.warn : "8EC5D6" }, line: { color: C.navy, width: 2 } });
    txt(s, String(i + 1), { x, y, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: live ? C.white : C.navy, align: "center", valign: "middle" });
    txt(s, t, { x, y: y + 0.65, w: bw, h: 0.75, fontSize: 14, color: C.white, bold: true });
    if (live) {
      s.addShape("roundRect", { x, y: y + 1.45, w: 1.35, h: 0.3, rectRadius: 0.06, fill: { color: C.warn }, line: { color: C.warn, width: 0 } });
      txt(s, "● " + c.live, { x, y: y + 1.45, w: 1.35, h: 0.3, fontSize: 11, bold: true, color: C.white, align: "center", valign: "middle" });
    }
  });
}

// 2 business problem: three cards
{
  const s = newSlide(1), d = D[1], c = T.s2;
  title(s, d.title);
  const n = 3, gap = 0.35, w = (CW - gap * 2) / 3, y = 1.8, h = 3.85;
  c.cards.forEach((k, i) => {
    const x = MX + i * (w + gap);
    s.addShape("roundRect", { x, y, w, h, rectRadius: 0.1, fill: { color: C.grey }, line: { color: C.line, width: 1 } });
    label(s, c.painLbl, x + 0.3, y + 0.25, w - 0.6, C.warn);
    txt(s, k.pain, { x: x + 0.3, y: y + 0.55, w: w - 0.6, h: 0.45, fontSize: 20, bold: true, color: C.navy });
    label(s, c.effLbl, x + 0.3, y + 1.15, w - 0.6);
    txt(s, k.effect, { x: x + 0.3, y: y + 1.45, w: w - 0.6, h: 0.4, fontSize: 16 });
    label(s, c.measLbl, x + 0.3, y + 2.1, w - 0.6, C.teal);
    txt(s, k.big, { x: x + 0.3, y: y + 2.4, w: w - 0.6, h: 0.85, fontSize: 48, bold: true, color: C.teal, valign: "middle" });
    txt(s, k.label, { x: x + 0.3, y: y + 3.25, w: w - 0.6, h: 0.35, fontSize: 14, color: C.muted });
  });
  s.addShape("roundRect", { x: MX, y: 5.95, w: CW, h: 0.75, rectRadius: 0.08, fill: { color: C.navy }, line: { color: C.navy, width: 0 } });
  txt(s, c.band, { x: MX + 0.3, y: 5.95, w: CW - 0.6, h: 0.75, fontSize: 18, bold: true, color: C.white, valign: "middle" });
}

// 3 architecture
{
  const s = newSlide(2), d = D[2];
  title(s, d.title);
  fitImage(s, "architecture", MX, 1.7, 9.3, 5.1, { alt: "Target architecture" });
  takeawaysCol(s, d.bullets, 10.1, 1.9, 2.65, 1.6);
}

// 4 routing
{
  const s = newSlide(3), d = D[3], c = T.s4;
  title(s, d.title);
  const im = fitImage(s, "routing", MX, 1.7, CW, 2.6, { left: false });
  label(s, c.layersTitle, MX, 4.45, 6);
  const n = c.layers.length, gap = 0.15, w = (9.4 - gap * (n - 1)) / n;
  c.layers.forEach((t, i) => chip(s, t, MX + i * (w + gap), 4.8, w, 0.7, { size: 13 }));
  chip(s, c.rejected, MX + 9.4 + 0.3, 4.8, CW - 9.7, 0.7, { fill: C.warnTint, line: C.warn, color: C.warn, size: 14 });
  takeawaysRow(s, d.bullets, 5.85, 1.0);
}

// 5 SEO
{
  const s = newSlide(4), d = D[4], c = T.s5;
  title(s, d.title);
  const hdr = c.head.map((t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.teal }, fontSize: 14, fontFace: FONT } }));
  const rows = c.rows.map((r) => r.map((t, j) => ({ text: t, options: { fontSize: 14, fontFace: FONT, color: C.text, bold: j === 1, fill: { color: C.white } } })));
  s.addTable([hdr, ...rows], { x: MX, y: 1.75, w: CW, colW: [4.2, 3.6, 4.3], rowH: 0.46, border: { type: "solid", color: C.line, pt: 1 }, margin: [0.04, 0.12, 0.04, 0.12], valign: "middle" });
  const n = c.chain.length, gap = 0.3, w = (CW - gap * (n - 1)) / n, y = 4.5;
  c.chain.forEach((t, i) => {
    const x = MX + i * (w + gap);
    chip(s, t, x, y, w, 0.75, { size: 13, fill: i === 1 ? C.teal : C.tint, color: i === 1 ? C.white : C.navy });
    if (i < n - 1) arrow(s, x + w + 0.03, y + 0.375, gap - 0.06);
  });
  takeawaysRow(s, d.bullets, 5.75, 1.0);
}

// 6 data
{
  const s = newSlide(5), d = D[5], c = T.s6;
  title(s, d.title);
  const lw = 7.4, rx = MX + lw + 0.4, rw = CW - lw - 0.4;
  label(s, c.left, MX, 1.75, lw, C.teal);
  fitImage(s, "erdContent", MX, 2.15, lw, 3.0, { left: true, top: true });
  label(s, c.right, rx, 1.75, rw, C.teal);
  fitImage(s, "erdLeads", rx, 2.15, 2.0, 2.4, { left: true, top: true });
  label(s, c.statesLbl, rx + 2.2, 2.15, rw - 2.2);
  const g = 0.12, cw = rw - 2.2;
  c.states.forEach((t, i) => chip(s, t, rx + 2.2, 2.5 + i * 0.55, cw, 0.42, { size: 12, fill: i >= 1 && i !== 2 ? C.warnTint : C.tint, line: i >= 1 && i !== 2 ? C.warn : C.teal, color: i >= 1 && i !== 2 ? C.warn : C.navy }));
  takeawaysRow(s, d.bullets, 5.6, 1.2);
}

// 7 CI/CD
{
  const s = newSlide(6), d = D[6], c = T.s7;
  title(s, d.title);
  fitImage(s, "cicd", MX, 1.5, CW, 1.4);
  label(s, c.orderTitle, MX, 2.95, 6);
  const n = c.order.length, gap = 0.3, w = (CW - gap * (n - 1)) / n, y = 3.25;
  c.order.forEach((t, i) => {
    const x = MX + i * (w + gap);
    chip(s, `${i + 1}  ${t}`, x, y, w, 0.5, { size: 13 });
    if (i < n - 1) arrow(s, x + w + 0.03, y + 0.25, gap - 0.06);
  });
  const hdr = c.classHead.map((t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.teal }, fontSize: 13, fontFace: FONT } }));
  const rows = c.classes.map((r, i) => r.map((t, j) => ({ text: t, options: { fontSize: 14, fontFace: FONT, color: j === 2 && i === 3 ? C.warn : C.text, bold: j === 0, fill: { color: i % 2 ? C.grey : C.white } } })));
  s.addTable([hdr, ...rows], { x: MX, y: 3.95, w: CW, colW: [3.3, 3.0, 3.0, CW - 9.3], rowH: 0.4, border: { type: "solid", color: C.line, pt: 1 }, margin: [0.03, 0.1, 0.03, 0.1], valign: "middle" });
  takeawaysRow(s, d.bullets, 6.1, 0.75);
}

// 8 demo
{
  const s = newSlide(7), d = D[7], c = T.s8;
  title(s, d.title);
  const n = 7, gap = 0.14, w = (CW - gap * (n - 1)) / n, y = 1.75, h = 1.6;
  c.steps.forEach((st, i) => {
    const x = MX + i * (w + gap);
    const warn = i >= 1 && i <= 3;
    s.addShape("roundRect", { x, y, w, h, rectRadius: 0.08, fill: { color: warn ? C.warnTint : C.tint }, line: { color: warn ? C.warn : C.teal, width: 1.25 } });
    badge(s, i + 1, x + 0.12, y + 0.14, 0.4, warn ? C.warn : C.teal);
    txt(s, st[0], { x: x + 0.12, y: y + 0.6, w: w - 0.24, h: 0.55, fontSize: 14, bold: true, color: warn ? "7A2A06" : C.navy });
    txt(s, st[1], { x: x + 0.12, y: y + 1.15, w: w - 0.24, h: 0.4, fontSize: 12, color: C.muted });
  });
  label(s, c.inside, MX, 3.5, 6);
  fitImage(s, "pipeline", MX, 3.8, CW, 2.0);
  s.addShape("roundRect", { x: MX, y: 5.95, w: CW, h: 0.75, rectRadius: 0.08, fill: { color: C.warnTint }, line: { color: C.warn, width: 1.5 } });
  txt(s, c.planB, { x: MX + 0.3, y: 5.95, w: 5.5, h: 0.75, fontSize: 22, bold: true, color: C.warn, valign: "middle" });
  txt(s, c.planBsub, { x: MX + 6.0, y: 5.95, w: CW - 6.3, h: 0.75, fontSize: 14, color: "7A2A06", valign: "middle", align: "right" });
}

// 9 P0 timeline
{
  const s = newSlide(8), d = D[8], c = T.s9;
  title(s, d.title);
  const n = 5, gap = 0.12, w = (CW - gap * 4) / 5, y = 1.8, h = 1.9;
  c.segs.forEach((sg, i) => {
    const x = MX + i * (w + gap);
    s.addShape("roundRect", { x, y, w, h, rectRadius: 0.08, fill: { color: i === 2 ? C.warnTint : C.grey }, line: { color: i === 2 ? C.warn : C.line, width: 1.25 } });
    txt(s, sg[0], { x: x + 0.15, y: y + 0.15, w: w - 0.3, h: 0.5, fontSize: 22, bold: true, color: C.warn });
    txt(s, sg[1], { x: x + 0.15, y: y + 0.75, w: w - 0.3, h: 1.1, fontSize: 17, color: C.text });
    chip(s, sg[2], x, y + h + 0.12, w, 0.42, { size: 12, fill: i === 0 ? C.grey : C.navy, line: i === 0 ? C.greyLine : C.navy, color: i === 0 ? C.muted : C.white });
  });
  label(s, c.rolesTitle, MX, 4.55, 5);
  const rg = 0.2, rw = (CW - rg * 3) / 4;
  c.roles.forEach((t, i) => chip(s, t, MX + i * (rw + rg), 4.85, rw, 0.55, { size: 14 }));
  takeawaysRow(s, d.bullets, 5.75, 1.0);
}

// 10 team
{
  const s = newSlide(9), d = D[9], c = T.s10;
  title(s, d.title);
  const gap = 0.3, w = (CW - gap * 2) / 3, y = 1.55, h = 3.7;
  c.cols.forEach((k, i) => {
    const x = MX + i * (w + gap);
    s.addShape("roundRect", { x, y, w, h, rectRadius: 0.1, fill: { color: C.grey }, line: { color: C.line, width: 1 } });
    s.addShape("roundRect", { x, y, w, h: 0.5, rectRadius: 0.1, fill: { color: C.teal }, line: { color: C.teal, width: 0 } });
    txt(s, k.who, { x: x + 0.25, y, w: w - 0.5, h: 0.5, fontSize: 19, bold: true, color: C.white, valign: "middle" });
    label(s, c.ownsLbl, x + 0.25, y + 0.58, w - 0.5, C.teal);
    txt(s, k.owns.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < k.owns.length - 1 } })), { x: x + 0.25, y: y + 0.85, w: w - 0.5, h: 1.2, fontSize: 12, paraSpaceAfter: 1 });
    label(s, c.testsLbl, x + 0.25, y + 2.1, w - 0.5, C.warn);
    txt(s, k.tests, { x: x + 0.25, y: y + 2.38, w: w - 0.5, h: 0.85, fontSize: 12, color: C.text });
    txt(s, c.decLbl + ": " + k.decides, { x: x + 0.25, y: y + 3.25, w: w - 0.5, h: 0.4, fontSize: 11, color: C.muted });
  });
  txt(s, c.allTests, { x: MX, y: 5.35, w: CW, h: 0.3, fontSize: 13, bold: true, color: C.navy });
  label(s, c.pairTitle, MX, 5.72, 6, C.warn);
  const pg = 0.2, pw = (CW - pg * 3) / 4;
  c.pairs.forEach((p, i) => {
    const x = MX + i * (pw + pg);
    s.addShape("roundRect", { x, y: 6.0, w: pw, h: 0.85, rectRadius: 0.08, fill: { color: C.amberTint }, line: { color: C.amber, width: 1 } });
    txt(s, p[0], { x: x + 0.15, y: 6.04, w: pw - 0.3, h: 0.5, fontSize: 13, bold: true, color: "5C3D06" });
    txt(s, p[1], { x: x + 0.15, y: 6.52, w: pw - 0.3, h: 0.28, fontSize: 12, color: "5C3D06" });
  });
}

// 11 AI agents
{
  const s = newSlide(10), d = D[10], c = T.s11;
  title(s, d.title);
  const bar = (_s, x, y, w, h, color) => s.addShape("rect", { x, y, w, h, fill: { color }, line: { color, width: 0 } });
  const rows = [1.8, 2.6, 3.4], sh = 0.6, sw = 3.2, hx = 5.1, hw = 3.13;
  // hub
  s.addShape("roundRect", { x: hx, y: 1.8, w: hw, h: 2.2, rectRadius: 0.12, fill: { color: C.navy }, line: { color: C.navy, width: 1 } });
  txt(s, c.hubLbl, { x: hx, y: 2.3, w: hw, h: 0.6, fontSize: 26, bold: true, color: C.white, align: "center", valign: "middle" });
  txt(s, c.hubSub, { x: hx + 0.2, y: 2.95, w: hw - 0.4, h: 0.7, fontSize: 14, color: "CFE3EA", align: "center", valign: "top" });
  // spokes: left 3, right 2 + on-demand
  const left = c.spokes.slice(0, 3), right = c.spokes.slice(3);
  left.forEach((t, i) => { bar(s, MX + sw, rows[i] + sh / 2 - 0.02, hx - MX - sw, 0.04, C.teal); chip(s, t, MX, rows[i], sw, sh, { size: 15 }); });
  const rx = W - MX - sw;
  right.forEach((t, i) => { bar(s, hx + hw, rows[i] + sh / 2 - 0.02, rx - hx - hw, 0.04, C.teal); chip(s, t, rx, rows[i], sw, sh, { size: 15 }); });
  bar(s, hx + hw, rows[2] + sh / 2 - 0.02, rx - hx - hw, 0.04, C.amber);
  s.addShape("roundRect", { x: rx, y: rows[2], w: sw, h: sh, rectRadius: 0.08, fill: { color: C.amberTint }, line: { color: C.amber, width: 1 } });
  txt(s, c.onDemand + ": " + c.onDemandSub, { x: rx + 0.08, y: rows[2], w: sw - 0.16, h: sh, fontSize: 13, bold: true, color: "5C3D06", align: "center", valign: "middle" });
  // 360 lifecycle band
  label(s, c.lifeTitle, MX, 4.3, 4, C.teal);
  const n = c.life.length, g = 0.12, w = (CW - g * (n - 1)) / n;
  c.life.forEach((p, i) => {
    const x = MX + i * (w + g);
    s.addShape("roundRect", { x, y: 4.62, w, h: 0.8, rectRadius: 0.08, fill: { color: C.tint }, line: { color: C.teal, width: 1 } });
    txt(s, p[0], { x: x + 0.05, y: 4.67, w: w - 0.1, h: 0.4, fontSize: 14, bold: true, color: C.navy, align: "center", valign: "middle" });
    txt(s, p[1], { x: x + 0.05, y: 5.07, w: w - 0.1, h: 0.3, fontSize: 11, color: C.teal, align: "center", valign: "middle" });
  });
  // harness layers
  label(s, c.layersTitle, MX, 5.6, 4, C.muted);
  const m = c.layers.length, lw = (CW - g * (m - 1)) / m;
  c.layers.forEach((t, i) => chip(s, t, MX + i * (lw + g), 5.9, lw, 0.42, { size: 12, bold: false, fill: i === m - 1 ? C.amberTint : C.grey, line: i === m - 1 ? C.amber : C.greyLine, color: i === m - 1 ? "5C3D06" : C.text }));
  txt(s, d.bullets.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < d.bullets.length - 1 } })), { x: MX, y: 6.45, w: CW, h: 0.5, fontSize: 13, paraSpaceAfter: 1 });
}

// 12 roadmap
{
  const s = newSlide(11), d = D[11], c = T.s12;
  title(s, d.title);
  const unit = CW / 12;
  let x = MX;
  c.phases.forEach((p, i) => {
    const w = unit * p[2];
    s.addShape("roundRect", { x: x + 0.03, y: 1.8, w: w - 0.06, h: 0.95, rectRadius: 0.08, fill: { color: i === 2 ? C.navy : C.teal }, line: { color: C.white, width: 1 } });
    txt(s, p[0], { x: x + 0.12, y: 1.85, w: w - 0.2, h: 0.5, fontSize: 13, bold: true, color: C.white, valign: "middle" });
    txt(s, p[1], { x: x + 0.15, y: 2.35, w: w - 0.3, h: 0.35, fontSize: 13, color: "CFE3EA" });
    txt(s, p[3], { x: x + 0.1, y: 2.9, w: w - 0.2, h: 1.0, fontSize: 13, color: C.text });
    x += w;
  });
  label(s, c.decTitle, MX, 4.2, 8, C.teal);
  const n = 5, g = 0.2, w = (CW - g * 4) / 5;
  c.decs.forEach((k, i) => {
    const xx = MX + i * (w + g);
    s.addShape("roundRect", { x: xx, y: 4.55, w, h: 2.15, rectRadius: 0.1, fill: { color: C.grey }, line: { color: C.line, width: 1 } });
    badge(s, i + 1, xx + 0.18, 4.7, 0.45, C.teal);
    txt(s, k[0], { x: xx + 0.18, y: 5.3, w: w - 0.36, h: 0.85, fontSize: 15, bold: true, color: C.navy });
    txt(s, k[1], { x: xx + 0.18, y: 6.2, w: w - 0.36, h: 0.4, fontSize: 13, color: C.teal, bold: true });
  });
}

mkdirSync(join(root, "dist"), { recursive: true });
if (HTML) {
  const f = join(root, "build", `${T.file}.html`);
  pres.writeHtml(f, FONT);
  console.log("wrote", f);
} else {
  const out = join(root, "dist", `${T.file}.pptx`);
  await pres.writeFile({ fileName: out });
  console.log("wrote", out);
}
