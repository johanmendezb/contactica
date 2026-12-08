// Minimal pptxgenjs-compatible recorder that renders each slide as absolutely positioned HTML (1920x1080).
// Used only to produce a PDF that looks the same as the PPTX (same coordinates, same fonts: Arial).
import { writeFileSync } from "node:fs";
const PX = 144; // px per inch (1920 / 13.333)
const PT = 2; // px per pt
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const col = (c) => (c ? "#" + c : "transparent");

class Slide {
  constructor(master, pres) { this.master = master; this.pres = pres; this.h = []; }
  addNotes() {}
  addShape(type, o) {
    const st = [`left:${o.x * PX}px`, `top:${o.y * PX}px`];
    if (type === "line") {
      const lw = (o.line?.width || 1) * PT;
      const len = o.w * PX;
      this.h.push(`<svg style="position:absolute;${st.join(";")};overflow:visible" width="${len}" height="${lw + 20}"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#${o.line.color}"/></marker></defs><line x1="0" y1="${10}" x2="${len}" y2="10" stroke="#${o.line.color}" stroke-width="${lw}" ${o.line.endArrowType ? 'marker-end="url(#a)"' : ""}/></svg>`);
      return;
    }
    const lw = o.line && o.line.width ? o.line.width * PT : 0;
    const radius = type === "ellipse" ? "50%" : type === "roundRect" ? `${(o.rectRadius || 0) * PX}px` : "0";
    st.push(`width:${o.w * PX}px`, `height:${o.h * PX}px`, `border-radius:${radius}`, `background:${o.fill ? col(o.fill.color) : "transparent"}`, `box-sizing:border-box`, lw ? `border:${lw}px solid ${col(o.line.color)}` : "border:0");
    this.h.push(`<div style="position:absolute;${st.join(";")}"></div>`);
  }
  addText(text, o) {
    const size = (o.fontSize || 14) * PT;
    const runs = Array.isArray(text) ? text : [{ text, options: {} }];
    const jc = { top: "flex-start", middle: "center", bottom: "flex-end" }[o.valign || "top"];
    const ta = o.align || "left";
    const paras = runs.map((r) => {
      const ro = r.options || {};
      const bullet = ro.bullet ? `<span style="position:absolute;left:0">&#8226;</span>` : "";
      const pad = ro.bullet ? `padding-left:${size * 1.1}px;position:relative;` : "";
      return `<div style="${pad}margin-bottom:${(o.paraSpaceAfter || 0) * PT}px;font-weight:${(ro.bold ?? o.bold) ? 700 : 400};color:${col(ro.color || o.color)}">${bullet}${esc(r.text).replace(/\n/g, "<br/>")}</div>`;
    }).join("");
    const st = `position:absolute;left:${o.x * PX}px;top:${o.y * PX}px;width:${o.w * PX}px;height:${o.h * PX}px;display:flex;flex-direction:column;justify-content:${jc};font-size:${size}px;line-height:1.2;text-align:${ta};letter-spacing:${(o.charSpacing || 0) * PT * 0.5}px;overflow:visible`;
    this.h.push(`<div style="${st}"><div>${paras}</div></div>`);
  }
  addImage(o) {
    this.h.push(`<img src="file://${o.path}" style="position:absolute;left:${o.x * PX}px;top:${o.y * PX}px;width:${o.w * PX}px;height:${o.h * PX}px"/>`);
  }
  addTable(rows, o) {
    const m = o.margin || [0, 0, 0, 0];
    const trs = rows.map((r) => `<tr style="height:${o.rowH * PX}px">${r.map((c, j) => {
      const co = c.options || {};
      return `<td style="width:${o.colW[j] * PX}px;padding:${m[0] * PX}px ${m[1] * PX}px ${m[2] * PX}px ${m[3] * PX}px;background:${co.fill ? col(co.fill.color) : "#fff"};color:${col(co.color || "1F2D36")};font-weight:${co.bold ? 700 : 400};font-size:${(co.fontSize || 14) * PT}px;box-sizing:border-box;border:${(o.border?.pt || 1) * PT}px solid ${col(o.border?.color)};vertical-align:middle">${esc(c.text)}</td>`;
    }).join("")}</tr>`).join("");
    this.h.push(`<table style="position:absolute;left:${o.x * PX}px;top:${o.y * PX}px;border-collapse:collapse;table-layout:fixed;width:${o.w * PX}px">${trs}</table>`);
  }
}

export class HtmlPres {
  constructor() { this.masters = {}; this.slides = []; }
  defineSlideMaster(m) { this.masters[m.title] = m; }
  addSlide({ masterName }) { const s = new Slide(masterName, this); this.slides.push(s); return s; }
  writeHtml(file, font) {
    const pages = this.slides.map((s, i) => {
      const m = this.masters[s.master];
      const bg = m.background.color;
      const holder = new Slide(s.master, this);
      for (const ob of m.objects || []) holder.addText(ob.text.text, { ...ob.text.options, valign: "top" });
      if (m.slideNumber) holder.addText(String(i + 1), { ...m.slideNumber, align: m.slideNumber.align });
      return `<section class="slide" style="background:#${bg}">${s.h.join("")}${holder.h.join("")}</section>`;
    });
    writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:1920px 1080px;margin:0}*{margin:0;padding:0}body{font-family:${font},Arial,sans-serif}.slide{position:relative;width:1920px;height:1080px;overflow:hidden;page-break-after:always;break-after:page}</style></head><body>${pages.join("")}</body></html>`);
  }
}
