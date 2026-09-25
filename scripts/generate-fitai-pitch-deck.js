const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Peefit";
pptx.company = "Peefit";
pptx.subject = "Investor pitch deck for SLINGSHOT 2026";
pptx.title = "Peefit Investor Pitch Deck - SLINGSHOT 2026";
pptx.lang = "en-US";
pptx.theme = {
  headFontFace: "Aptos Display",
  bodyFontFace: "Aptos",
  lang: "en-US"
};
pptx.defineLayout({ name: "WIDE", width: 13.333, height: 7.5 });
pptx.layout = "WIDE";
pptx.margin = 0;

const OUT_DIR = path.join(process.cwd(), "docs", "pitch-deck");
const OUT_FILE = path.join(OUT_DIR, "Peefit_SLINGSHOT_2026_Investor_Pitch_Deck.pptx");

const C = {
  navy: "081A33",
  navy2: "0A1E3D",
  ink: "171C1F",
  slate: "617089",
  muted: "8A95A8",
  cream: "F5F0EB",
  ice: "F6FAFE",
  white: "FFFFFF",
  purple: "6B38D4",
  purple2: "8455EF",
  lavender: "EDE9FE",
  teal: "006A61",
  teal2: "0D9488",
  mint: "34D399",
  sky: "3B82F6",
  sky2: "38BDF8",
  coral: "EA7A66",
  red: "F87171",
  amber: "FBBF24",
  border: "DDE5EF",
  surface: "FFFFFF",
  soft: "EEF3F8"
};

function addBg(slide, dark = false) {
  slide.background = { color: dark ? C.navy : C.ice };
  if (dark) {
    slide.addShape(pptx.ShapeType.arc, { x: -1.2, y: -1.1, w: 5.4, h: 5.4, line: { color: C.teal, transparency: 100 }, fill: { color: C.teal, transparency: 55 }, adjustPoint: 0.26 });
    slide.addShape(pptx.ShapeType.arc, { x: 8.5, y: 4.1, w: 6.2, h: 6.2, line: { color: C.purple, transparency: 100 }, fill: { color: C.purple, transparency: 60 }, adjustPoint: 0.26 });
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, line: { color: C.navy, transparency: 100 }, fill: { color: C.navy, transparency: 8 } });
  } else {
    slide.addShape(pptx.ShapeType.arc, { x: -1.8, y: -1.6, w: 5, h: 5, line: { color: C.teal2, transparency: 100 }, fill: { color: C.teal2, transparency: 86 }, adjustPoint: 0.26 });
    slide.addShape(pptx.ShapeType.arc, { x: 9.7, y: -1.3, w: 4.6, h: 4.6, line: { color: C.purple, transparency: 100 }, fill: { color: C.purple, transparency: 88 }, adjustPoint: 0.26 });
    slide.addShape(pptx.ShapeType.arc, { x: 10.2, y: 5.3, w: 4.2, h: 4.2, line: { color: C.sky2, transparency: 100 }, fill: { color: C.sky2, transparency: 90 }, adjustPoint: 0.26 });
  }
}

function addHeader(slide, title, kicker = "", dark = false) {
  if (kicker) {
    slide.addText(kicker.toUpperCase(), {
      x: 0.55, y: 0.34, w: 6.7, h: 0.24,
      fontFace: "Aptos", fontSize: 8.5, bold: true, charSpace: 1.4,
      color: dark ? "BDEEE8" : C.teal
    });
  }
  slide.addText(title, {
    x: 0.55, y: 0.62, w: 8.8, h: 0.56,
    fontFace: "Aptos Display", fontSize: 27, bold: true,
    color: dark ? C.white : C.navy
  });
  slide.addText("Peefit", {
    x: 11.55, y: 0.42, w: 1.25, h: 0.35,
    fontSize: 13, bold: true, color: dark ? C.white : C.navy,
    align: "right"
  });
}

function addFooter(slide, n, dark = false) {
  slide.addShape(pptx.ShapeType.line, { x: 0.55, y: 7.08, w: 12.2, h: 0, line: { color: dark ? "345066" : C.border, transparency: 15, width: 0.7 } });
  slide.addText(`SLINGSHOT 2026 | Health & Biomedical | ${String(n).padStart(2, "0")}`, {
    x: 0.55, y: 7.15, w: 5.1, h: 0.18,
    fontSize: 7.2, color: dark ? "AFC2D8" : C.slate
  });
}

function card(slide, x, y, w, h, opts = {}) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h,
    rectRadius: 0.12,
    line: { color: opts.line || C.border, transparency: opts.lineT ?? 5, width: opts.lineW ?? 1 },
    fill: { color: opts.fill || C.white, transparency: opts.fillT ?? 0 },
    shadow: opts.shadow === false ? undefined : { type: "outer", color: "9AA8BD", opacity: 0.12, blur: 2, angle: 45, distance: 1.2 }
  });
}

function pill(slide, text, x, y, w, fill, color = C.white) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h: 0.34,
    rectRadius: 0.08,
    line: { color: fill, transparency: 100 },
    fill: { color: fill }
  });
  slide.addText(text, { x, y: y + 0.07, w, h: 0.12, fontSize: 8.5, bold: true, color, align: "center", margin: 0 });
}

function metric(slide, label, value, sub, x, y, w, color = C.purple) {
  card(slide, x, y, w, 1.05, { fill: C.white });
  slide.addText(value, { x: x + 0.18, y: y + 0.16, w: w - 0.36, h: 0.3, fontSize: 22, bold: true, color });
  slide.addText(label.toUpperCase(), { x: x + 0.18, y: y + 0.52, w: w - 0.36, h: 0.16, fontSize: 7.5, bold: true, charSpace: 0.5, color: C.slate });
  if (sub) slide.addText(sub, { x: x + 0.18, y: y + 0.76, w: w - 0.36, h: 0.16, fontSize: 7.4, color: C.muted });
}

function bulletList(slide, items, x, y, w, h, opts = {}) {
  const lines = items.map((item) => ({ text: item, options: { bullet: { indent: 9 }, hanging: 3, breakLine: true } }));
  slide.addText(lines, {
    x, y, w, h,
    fontSize: opts.fontSize || 11,
    color: opts.color || C.slate,
    fit: "shrink",
    breakLine: false,
    margin: 0.02,
    paraSpaceAfterPt: opts.space || 7
  });
}

function table(slide, rows, x, y, w, h, opts = {}) {
  slide.addTable(rows, {
    x, y, w, h,
    border: { type: "solid", color: opts.border || C.border, pt: 0.7 },
    fill: { color: C.white },
    color: C.navy,
    fontSize: opts.fontSize || 8.2,
    valign: "mid",
    margin: 0.08,
    fit: "shrink"
  });
}

function progressBar(slide, x, y, w, pct, color) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h: 0.14, rectRadius: 0.03, line: { color: "DDE5EF", transparency: 100 }, fill: { color: "DDE5EF" } });
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w: w * pct, h: 0.14, rectRadius: 0.03, line: { color, transparency: 100 }, fill: { color } });
}

function simpleBarChart(slide, data, x, y, w, h, color = C.purple) {
  const max = Math.max(...data.map((d) => d.value));
  const gap = 0.16;
  const bw = (w - gap * (data.length - 1)) / data.length;
  data.forEach((d, i) => {
    const bh = (d.value / max) * (h - 0.5);
    const bx = x + i * (bw + gap);
    const by = y + h - 0.34 - bh;
    slide.addShape(pptx.ShapeType.roundRect, { x: bx, y: by, w: bw, h: bh, rectRadius: 0.03, line: { color, transparency: 100 }, fill: { color: d.color || color, transparency: 2 } });
    slide.addText(d.label, { x: bx - 0.05, y: y + h - 0.22, w: bw + 0.1, h: 0.16, fontSize: 7.3, color: C.slate, align: "center" });
    slide.addText(d.display || String(d.value), { x: bx - 0.06, y: by - 0.25, w: bw + 0.12, h: 0.16, fontSize: 7.3, bold: true, color: C.navy, align: "center" });
  });
}

function phone(slide, x, y, title, accent, lines) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w: 1.66, h: 3.08, rectRadius: 0.15, line: { color: "D2DAE6", width: 1 }, fill: { color: C.white }, shadow: { type: "outer", color: "60708A", opacity: 0.16, blur: 2, angle: 45, distance: 1 } });
  slide.addShape(pptx.ShapeType.roundRect, { x: x + 0.15, y: y + 0.16, w: 1.36, h: 0.4, rectRadius: 0.06, line: { color: accent, transparency: 100 }, fill: { color: accent, transparency: 8 } });
  slide.addText(title, { x: x + 0.25, y: y + 0.28, w: 1.16, h: 0.12, fontSize: 7.5, bold: true, color: C.white, align: "center", margin: 0 });
  lines.forEach((line, idx) => {
    const ly = y + 0.78 + idx * 0.42;
    slide.addShape(pptx.ShapeType.roundRect, { x: x + 0.18, y: ly, w: 1.3, h: 0.28, rectRadius: 0.04, line: { color: "E7EDF5", transparency: 100 }, fill: { color: idx % 2 ? "F2F6FA" : "EEF3F8" } });
    slide.addText(line, { x: x + 0.28, y: ly + 0.08, w: 1.1, h: 0.1, fontSize: 5.8, color: C.navy, margin: 0, fit: "shrink" });
  });
}

function addSlideTitle(slide, n, title, kicker) {
  addBg(slide);
  addHeader(slide, title, kicker);
  addFooter(slide, n);
}

// 1
{
  const slide = pptx.addSlide();
  addBg(slide, true);
  pill(slide, "SLINGSHOT 2026 | HEALTH & BIOMEDICAL", 8.94, 0.54, 3.55, C.teal2);
  slide.addText("Peefit", { x: 0.78, y: 1.65, w: 4.4, h: 0.8, fontSize: 56, bold: true, color: C.white, margin: 0 });
  slide.addText("The AI-powered health and fitness operating system for everyday people.", {
    x: 0.84, y: 2.58, w: 6.9, h: 0.58, fontSize: 22, color: "DDEBFF", bold: true, fit: "shrink"
  });
  slide.addText("Nutrition + movement + body intelligence + coaching + community in one adaptive mobile platform.", {
    x: 0.86, y: 3.45, w: 6.6, h: 0.46, fontSize: 13, color: "B9C9DA"
  });
  card(slide, 8.25, 1.62, 3.65, 3.4, { fill: "FFFFFF", fillT: 92, line: "FFFFFF", lineT: 68 });
  ["Today", "Fuel", "Move", "Body Report", "AI Coach", "Community"].forEach((t, i) => {
    const angle = (i / 6) * Math.PI * 2;
    const cx = 10.07 + Math.cos(angle) * 1.15;
    const cy = 3.25 + Math.sin(angle) * 0.9;
    slide.addShape(pptx.ShapeType.ellipse, { x: cx - 0.38, y: cy - 0.18, w: 0.76, h: 0.36, line: { color: "FFFFFF", transparency: 68 }, fill: { color: i % 2 ? C.purple : C.teal2, transparency: 8 } });
    slide.addText(t, { x: cx - 0.36, y: cy - 0.05, w: 0.72, h: 0.1, fontSize: 5.8, bold: true, color: C.white, align: "center", margin: 0, fit: "shrink" });
  });
  slide.addShape(pptx.ShapeType.ellipse, { x: 9.54, y: 2.82, w: 1.08, h: 1.08, line: { color: C.white, transparency: 25 }, fill: { color: C.white, transparency: 8 } });
  slide.addText("AI", { x: 9.54, y: 3.18, w: 1.08, h: 0.16, fontSize: 18, bold: true, color: C.white, align: "center", margin: 0 });
  slide.addText("Founder: [Your Name]  |  Category: Health & Biomedical  |  Singapore", {
    x: 0.85, y: 6.58, w: 7.2, h: 0.18, fontSize: 10, color: "B9C9DA"
  });
}

// 2
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 2, "Fitness Is Broken. Apps Are Failing.", "Problem");
  metric(slide, "Abandon in 3 days", "77%", "Fitness app users", 0.62, 1.45, 2.15, C.red);
  metric(slide, "Active after 30 days", "8-12%", "Retention window", 3.0, 1.45, 2.15, C.amber);
  metric(slide, "Apps per user", "5+", "Disconnected tools", 5.38, 1.45, 2.15, C.purple);
  card(slide, 8.0, 1.35, 4.65, 3.05);
  slide.addText("Retention cliff", { x: 8.28, y: 1.62, w: 2.4, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  const pts = [
    [8.45, 3.8], [9.25, 2.25], [10.1, 2.65], [11.85, 3.2]
  ];
  slide.addShape(pptx.ShapeType.line, { x: 8.42, y: 3.96, w: 3.75, h: 0, line: { color: C.border, width: 1 } });
  slide.addShape(pptx.ShapeType.line, { x: 8.42, y: 2.0, w: 0, h: 2.0, line: { color: C.border, width: 1 } });
  for (let i = 0; i < pts.length - 1; i++) {
    slide.addShape(pptx.ShapeType.line, { x: pts[i][0], y: pts[i][1], w: pts[i + 1][0] - pts[i][0], h: pts[i + 1][1] - pts[i][1], line: { color: C.red, width: 2.5 } });
  }
  ["Day 0", "Day 3", "Day 7", "Day 30"].forEach((l, i) => slide.addText(l, { x: 8.18 + i * 0.95, y: 4.08, w: 0.8, h: 0.12, fontSize: 6.7, color: C.slate, align: "center" }));
  ["100%", "23%", "15%", "10%"].forEach((l, i) => slide.addText(l, { x: pts[i][0] - 0.23, y: pts[i][1] - 0.28, w: 0.46, h: 0.12, fontSize: 6.6, bold: true, color: C.red, align: "center" }));
  card(slide, 0.62, 3.0, 6.9, 3.55);
  slide.addText("Pain points that create churn", { x: 0.95, y: 3.28, w: 3.2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  table(slide, [
    [{ text: "User says", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Real problem", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["I don't know what workout to do.", "Information overload; no adaptive guidance."],
    ["My wearable shows data but doesn't coach me.", "Data does not become action."],
    ["I lose motivation after a few days.", "No accountability loop."],
    ["I use too many apps.", "Fragmented health experience."]
  ], 0.94, 3.72, 6.28, 2.27, { fontSize: 7.4 });
  card(slide, 8.0, 4.7, 4.65, 1.85, { fill: "FFF3F1", line: "FFD5CD" });
  slide.addText("The opportunity", { x: 8.3, y: 5.02, w: 2.3, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  slide.addText("Users do not need another tracker. They need one system that understands their data and tells them what to do next.", { x: 8.3, y: 5.42, w: 3.9, h: 0.48, fontSize: 11, color: C.slate, fit: "shrink" });
}

// 3
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 3, "Perfect Market Timing", "Why now");
  const bars = [
    { label: "Fitness Apps", display: "$22.4B", value: 22.4, color: C.purple },
    { label: "Digital Health Coaching", display: "$11.0B", value: 11.0, color: C.teal2 },
    { label: "Wellness Economy", display: "$6.8T", value: 68, color: C.sky }
  ];
  card(slide, 0.72, 1.45, 5.8, 4.55);
  slide.addText("High-growth markets converging", { x: 1.05, y: 1.76, w: 3.6, h: 0.24, fontSize: 16, bold: true, color: C.navy });
  simpleBarChart(slide, bars, 1.1, 2.35, 4.9, 2.65);
  slide.addText("Source-backed public market references; figures rounded for pitch use.", { x: 1.1, y: 5.45, w: 4.8, h: 0.18, fontSize: 7, color: C.muted });
  const tailwinds = [
    ["AI personalization", "Consumers expect adaptive coaching, not static content."],
    ["Preventive health", "Wellness is moving upstream before clinical intervention."],
    ["Wearable data", "More health signals create demand for interpretation."],
    ["Creator economy", "Fitness creators need monetization and trust tools."],
    ["Hybrid fitness", "Home, gym, and studio habits now coexist."]
  ];
  tailwinds.forEach((t, i) => {
    const y = 1.42 + i * 0.88;
    card(slide, 7.0, y, 5.55, 0.67, { fill: C.white, shadow: i === 0 });
    slide.addText(t[0], { x: 7.28, y: y + 0.16, w: 1.8, h: 0.16, fontSize: 10.5, bold: true, color: i % 2 ? C.teal : C.purple });
    slide.addText(t[1], { x: 9.1, y: y + 0.15, w: 3.1, h: 0.18, fontSize: 8.4, color: C.slate, fit: "shrink" });
  });
}

// 4
{
  const slide = pptx.addSlide();
  addBg(slide, true);
  addHeader(slide, "One App. One Intelligence. One Operating System.", "Solution", true);
  addFooter(slide, 4, true);
  slide.addShape(pptx.ShapeType.ellipse, { x: 5.78, y: 2.42, w: 1.8, h: 1.8, line: { color: C.white, transparency: 20 }, fill: { color: C.white, transparency: 7 } });
  slide.addText("Peefit", { x: 5.78, y: 3.08, w: 1.8, h: 0.18, fontSize: 21, bold: true, color: C.white, align: "center" });
  const pillars = [
    ["Today", "Daily health dashboard", 3.08, 1.35, C.sky],
    ["Fuel", "Food, barcode, photo macros", 7.98, 1.35, C.teal2],
    ["Move", "1000+ exercises + timers", 2.34, 3.42, C.coral],
    ["Body Report", "Health score + PDF", 8.68, 3.42, C.amber],
    ["AI Coach", "Context-aware guidance", 3.08, 5.48, C.purple],
    ["Community", "Creators, live, DMs", 7.98, 5.48, C.mint]
  ];
  pillars.forEach(([name, desc, x, y, color]) => {
    card(slide, x, y, 2.24, 0.86, { fill: "FFFFFF", fillT: 89, line: "FFFFFF", lineT: 60 });
    slide.addText(name, { x: x + 0.18, y: y + 0.17, w: 1.8, h: 0.16, fontSize: 12.5, bold: true, color });
    slide.addText(desc, { x: x + 0.18, y: y + 0.45, w: 1.86, h: 0.12, fontSize: 7.5, color: "C8D6E3", fit: "shrink" });
    slide.addShape(pptx.ShapeType.line, { x: x + 1.12, y: y + 0.43, w: 5.56 - x, h: 2.9 - y, line: { color: "FFFFFF", transparency: 72, width: 1 } });
  });
  slide.addText("Peefit turns scattered tracking into a guided daily behavior-change system.", { x: 0.8, y: 6.23, w: 7.5, h: 0.24, fontSize: 15, bold: true, color: "DDEBFF" });
}

// 5
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 5, "Product Experience Built for Daily Use", "Product demo");
  phone(slide, 0.72, 1.42, "Today", C.purple, ["Steps ring", "Energy", "AI insight", "Quick actions"]);
  phone(slide, 2.72, 1.42, "Fuel", C.teal, ["Photo log", "Barcode", "Macros", "Water"]);
  phone(slide, 4.72, 1.42, "Move", C.coral, ["GIFs", "Filters", "Workout timer", "Details"]);
  phone(slide, 6.72, 1.42, "Body", C.sky, ["BMI/BMR", "Risk score", "Targets", "PDF"]);
  phone(slide, 8.72, 1.42, "Coach", C.purple2, ["Context chat", "Voice", "History", "Actions"]);
  phone(slide, 10.72, 1.42, "Social", C.navy, ["Feed", "DMs", "Live", "Creators"]);
  card(slide, 0.72, 5.08, 11.66, 1.13);
  slide.addText("Built product highlights", { x: 1.02, y: 5.34, w: 2.2, h: 0.18, fontSize: 14, bold: true, color: C.navy });
  slide.addText("Light/dark themes  |  11 languages  |  Supabase auth/storage/realtime  |  HealthKit + Health Connect  |  Sentry crash reporting  |  Store compliance assets", { x: 1.02, y: 5.75, w: 10.5, h: 0.17, fontSize: 9.4, color: C.slate, fit: "shrink" });
}

// 6
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 6, "Coaching That Actually Knows You", "AI advantage");
  card(slide, 0.72, 1.42, 5.65, 4.7);
  slide.addText("Context engine", { x: 1.08, y: 1.72, w: 2.1, h: 0.2, fontSize: 16, bold: true, color: C.navy });
  const sources = [["Profile", "Goal, age, body metrics"], ["Food logs", "Calories, macros, habits"], ["Workouts", "Movement history"], ["Body Reports", "Health score + risks"], ["Calendar", "Plans + reminders"], ["Daily summaries", "Steps, active time, energy"]];
  sources.forEach((s, i) => {
    const y = 2.18 + i * 0.52;
    slide.addShape(pptx.ShapeType.ellipse, { x: 1.1, y, w: 0.18, h: 0.18, line: { color: C.teal2, transparency: 100 }, fill: { color: i % 2 ? C.purple : C.teal2 } });
    slide.addText(s[0], { x: 1.42, y: y - 0.03, w: 1.12, h: 0.12, fontSize: 9.3, bold: true, color: C.navy });
    slide.addText(s[1], { x: 2.62, y: y - 0.03, w: 2.8, h: 0.12, fontSize: 8.5, color: C.slate });
  });
  card(slide, 7.0, 1.42, 5.55, 4.7);
  slide.addText("Peefit vs. single-purpose apps", { x: 7.32, y: 1.72, w: 3.2, h: 0.2, fontSize: 16, bold: true, color: C.navy });
  table(slide, [
    [{ text: "Capability", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Peefit", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Typical app", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["Food + workout tracking", "Yes", "Partial"],
    ["Health interpretation", "Yes", "Limited"],
    ["Personal AI context", "Yes", "No"],
    ["Creator/community layer", "Yes", "Rare"],
    ["Multilingual global UX", "11 languages", "Varies"]
  ], 7.32, 2.18, 4.9, 2.52, { fontSize: 7.5 });
  slide.addText("Moat: longitudinal, multi-dimensional health data that makes coaching more personal over time.", { x: 7.32, y: 5.18, w: 4.7, h: 0.3, fontSize: 11, bold: true, color: C.purple, fit: "shrink" });
}

// 7
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 7, "The Body Report Turns Metrics Into Action", "Health intelligence");
  card(slide, 0.76, 1.34, 3.2, 4.95, { fill: C.navy2, line: C.navy2 });
  slide.addText("Health Score", { x: 1.1, y: 1.74, w: 1.9, h: 0.2, fontSize: 15, bold: true, color: C.white });
  slide.addText("42/100", { x: 1.08, y: 2.32, w: 2.5, h: 0.48, fontSize: 36, bold: true, color: C.coral });
  progressBar(slide, 1.12, 3.04, 2.24, 0.42, C.coral);
  [["BMI", "Obese Class II"], ["BMR", "2,384 kcal/day"], ["TDEE", "3,055 kcal/day"], ["Risk", "Metabolic: High"]].forEach((r, i) => {
    slide.addText(r[0], { x: 1.12, y: 3.55 + i * 0.48, w: 0.6, h: 0.12, fontSize: 8, bold: true, color: "AFC2D8" });
    slide.addText(r[1], { x: 1.75, y: 3.55 + i * 0.48, w: 1.7, h: 0.12, fontSize: 8.4, color: C.white });
  });
  card(slide, 4.42, 1.34, 3.8, 4.95);
  slide.addText("Report modules", { x: 4.78, y: 1.72, w: 2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  bulletList(slide, ["BMI, BMR, TDEE, body-fat estimate", "Waist-to-hip and waist-to-height risk indicators", "Nutrition targets and exercise prescription", "History filters and PDF export", "Shareable with trainers, coaches, or providers"], 4.82, 2.2, 2.9, 2.7, { fontSize: 9.6, space: 6 });
  card(slide, 8.68, 1.34, 3.75, 4.95);
  slide.addText("Why it matters", { x: 9.02, y: 1.72, w: 2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  slide.addText("Most apps show numbers. Peefit explains what they mean and what to do next.", { x: 9.02, y: 2.22, w: 2.75, h: 0.38, fontSize: 12.5, bold: true, color: C.purple, fit: "shrink" });
  slide.addText("This is the bridge between consumer fitness and preventive health: accessible, understandable, and action-oriented.", { x: 9.02, y: 3.04, w: 2.78, h: 0.74, fontSize: 10.2, color: C.slate, fit: "shrink" });
}

// 8
{
  const slide = pptx.addSlide();
  addBg(slide, true);
  addHeader(slide, "A Complete Behavior Change Loop", "Engagement engine", true);
  addFooter(slide, 8, true);
  const steps = [["Measure", 5.58, 1.45], ["Understand", 7.78, 2.16], ["Act", 7.78, 4.25], ["Track", 5.58, 4.95], ["Coach", 3.38, 4.25], ["Community", 3.38, 2.16]];
  steps.forEach(([s, x, y], i) => {
    slide.addShape(pptx.ShapeType.ellipse, { x, y, w: 1.55, h: 0.72, line: { color: C.white, transparency: 45 }, fill: { color: i % 2 ? C.purple : C.teal2, transparency: 6 } });
    slide.addText(s, { x, y: y + 0.25, w: 1.55, h: 0.12, fontSize: 10, bold: true, color: C.white, align: "center", margin: 0 });
  });
  slide.addShape(pptx.ShapeType.ellipse, { x: 5.18, y: 2.78, w: 2.35, h: 1.05, line: { color: C.white, transparency: 55 }, fill: { color: C.white, transparency: 88 } });
  slide.addText("Habit Loop", { x: 5.18, y: 3.17, w: 2.35, h: 0.16, fontSize: 17, bold: true, color: C.white, align: "center" });
  slide.addText("The loop is designed to move users from data collection to repeatable daily action.", { x: 2.42, y: 6.1, w: 8.5, h: 0.24, fontSize: 14, bold: true, color: "DDEBFF", align: "center" });
}

// 9
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 9, "Community Flywheel Creates Defensibility", "Network effects");
  const fly = [["Users", 1.35, 2.05, C.purple], ["Posts", 3.15, 1.45, C.teal], ["Engagement", 5.1, 2.05, C.sky], ["Creators", 7.0, 1.45, C.coral], ["Marketplace", 8.92, 2.05, C.amber], ["Rewards", 10.72, 1.45, C.mint]];
  fly.forEach(([name, x, y, color], i) => {
    slide.addShape(pptx.ShapeType.roundRect, { x, y, w: 1.35, h: 0.72, rectRadius: 0.07, line: { color, transparency: 20 }, fill: { color, transparency: 6 } });
    slide.addText(name, { x, y: y + 0.26, w: 1.35, h: 0.12, fontSize: 9, bold: true, color: C.navy, align: "center", margin: 0 });
    if (i < fly.length - 1) slide.addShape(pptx.ShapeType.line, { x: x + 1.36, y: y + 0.36, w: 0.42, h: (fly[i + 1][2] - y), line: { color: C.slate, transparency: 30, width: 1.4, beginArrowType: "none", endArrowType: "triangle" } });
  });
  card(slide, 0.8, 3.55, 5.65, 2.45);
  slide.addText("Social product layers already designed", { x: 1.12, y: 3.88, w: 3.2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  bulletList(slide, ["Post feed, comments, likes, saves, shares", "WhatsApp-style private, group, and archived chats", "Creator profiles with verification and notification controls", "Live workouts with chat and engagement", "Referral and rewards dashboard"], 1.14, 4.3, 4.5, 1.2, { fontSize: 8.7, space: 4 });
  card(slide, 6.9, 3.55, 5.55, 2.45, { fill: "EEFDF8", line: "BDEEDD" });
  slide.addText("Why investors should care", { x: 7.22, y: 3.88, w: 2.7, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  slide.addText("Pure trackers compete on features. Communities compound: more creators bring more content, more content brings more users, more users bring more data and revenue.", { x: 7.22, y: 4.34, w: 4.52, h: 0.58, fontSize: 10.3, color: C.slate, fit: "shrink" });
}

// 10
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 10, "Multiple Revenue Streams", "Business model");
  table(slide, [
    [{ text: "Stream", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Offer", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Pricing", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["Freemium", "Core tracking, basic insights", "$0"],
    ["Premium Monthly", "Unlimited AI, reports, advanced analytics", "$9.99/mo"],
    ["Premium Yearly", "Annual plan with discount", "$79.99/yr"],
    ["One-time Purchases", "Custom plans, reports, upgrades", "$4.99-$29.99"],
    ["Creator Marketplace", "Commission on offers/content", "10-15%"],
    ["Corporate Wellness", "Employer or institutional plans", "Enterprise"]
  ], 0.82, 1.52, 6.3, 3.38, { fontSize: 8.5 });
  card(slide, 7.65, 1.52, 4.78, 3.38);
  slide.addText("Projected revenue path", { x: 7.98, y: 1.84, w: 2.5, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  simpleBarChart(slide, [
    { label: "Y1", value: 50, display: "$50K", color: C.teal2 },
    { label: "Y2", value: 500, display: "$500K", color: C.purple },
    { label: "Y3", value: 2000, display: "$2M+", color: C.navy }
  ], 8.06, 2.45, 3.8, 1.78);
  slide.addText("Model uses a freemium wedge, subscription expansion, and creator-led marketplace monetization.", { x: 7.98, y: 4.55, w: 3.8, h: 0.28, fontSize: 9.2, color: C.slate, fit: "shrink" });
  card(slide, 0.82, 5.28, 11.61, 0.92, { fill: C.lavender, line: "D8CFFF" });
  slide.addText("Investment thesis", { x: 1.12, y: 5.58, w: 1.55, h: 0.16, fontSize: 10, bold: true, color: C.purple });
  slide.addText("A high-frequency consumer habit with subscription upside, creator marketplace expansion, and B2B wellness optionality.", { x: 2.75, y: 5.58, w: 8.9, h: 0.16, fontSize: 9.4, bold: true, color: C.navy });
}

// 11
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 11, "Massive TAM, Focused Beachhead", "Market opportunity");
  metric(slide, "Fitness app market", "$22.4B", "2026 estimate", 0.82, 1.48, 2.4, C.purple);
  metric(slide, "Digital health coaching", "$11.0B", "2024 estimate", 3.55, 1.48, 2.4, C.teal2);
  metric(slide, "Wellness economy", "$6.8T", "2024 global market", 6.28, 1.48, 2.4, C.sky);
  metric(slide, "Wellness forecast", "$9.8T", "Projected by 2029", 9.01, 1.48, 2.4, C.amber);
  card(slide, 0.82, 3.05, 5.45, 2.95);
  slide.addText("Target wedge", { x: 1.12, y: 3.38, w: 1.7, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  bulletList(slide, ["Fitness beginners and weight-loss users", "Wearable users who need interpretation", "Wellness creators and trainers", "University and corporate wellness programs", "Global multilingual users"], 1.14, 3.82, 4.2, 1.38, { fontSize: 9.2, space: 5 });
  card(slide, 6.82, 3.05, 5.6, 2.95);
  slide.addText("SLINGSHOT category fit", { x: 7.12, y: 3.38, w: 2.65, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  [["Health & Biomedical", "Preventive health and behavior change"], ["Advanced Computing", "AI coaching and personalization"], ["Digital Technologies", "Privacy, identity, secure health data"]].forEach((r, i) => {
    const y = 3.86 + i * 0.58;
    pill(slide, r[0], 7.12, y, 1.75, i === 0 ? C.teal : i === 1 ? C.purple : C.navy);
    slide.addText(r[1], { x: 9.1, y: y + 0.1, w: 2.55, h: 0.12, fontSize: 8.5, color: C.slate, fit: "shrink" });
  });
}

// 12
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 12, "Our Moat Is Our Architecture", "Competitive advantage");
  table(slide, [
    [{ text: "Advantage", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "How Peefit wins", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["Unified context", "Food, workouts, body metrics, coaching, calendar, community."],
    ["Longitudinal data", "Richer history improves personalization over time."],
    ["Creator network", "More creators create more content and distribution."],
    ["Health intelligence", "Body Report translates metrics into action."],
    ["Global-ready UX", "11 languages and accessible mobile design."],
    ["Trust + compliance", "Account deletion, privacy assets, Sentry, verification."]
  ], 0.82, 1.48, 5.9, 3.3, { fontSize: 8.4 });
  card(slide, 7.25, 1.48, 5.15, 3.3);
  slide.addText("Positioning map", { x: 7.58, y: 1.82, w: 2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  slide.addShape(pptx.ShapeType.line, { x: 8.0, y: 4.05, w: 3.65, h: 0, line: { color: C.border, width: 1.2 } });
  slide.addShape(pptx.ShapeType.line, { x: 8.0, y: 2.05, w: 0, h: 2.0, line: { color: C.border, width: 1.2 } });
  slide.addText("Generic", { x: 10.85, y: 4.16, w: 0.8, h: 0.1, fontSize: 6.5, color: C.slate });
  slide.addText("Personalized", { x: 7.62, y: 1.8, w: 1, h: 0.1, fontSize: 6.5, color: C.slate });
  const dots = [["Chatbots", 8.3, 3.28, C.sky], ["Trackers", 9.1, 3.72, C.coral], ["Workout Apps", 10.1, 3.1, C.amber], ["Peefit", 10.72, 2.18, C.purple]];
  dots.forEach((d) => {
    slide.addShape(pptx.ShapeType.ellipse, { x: d[1], y: d[2], w: 0.18, h: 0.18, line: { color: d[3], transparency: 100 }, fill: { color: d[3] } });
    slide.addText(d[0], { x: d[1] + 0.22, y: d[2] - 0.02, w: 0.9, h: 0.1, fontSize: 6.6, bold: d[0] === "Peefit", color: d[0] === "Peefit" ? C.purple : C.slate });
  });
  card(slide, 0.82, 5.18, 11.58, 0.78, { fill: "EEFDF8", line: "BDEEDD" });
  slide.addText("Thesis: Single-purpose fitness apps can copy features; they cannot quickly copy connected context + health intelligence + social graph.", { x: 1.1, y: 5.46, w: 10.8, h: 0.14, fontSize: 9.8, bold: true, color: C.navy });
}

// 13
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 13, "Product Built. Testing Next.", "Traction");
  card(slide, 0.72, 1.38, 6.15, 4.95);
  slide.addText("Built so far", { x: 1.02, y: 1.72, w: 1.8, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  bulletList(slide, [
    "5-tab mobile navigation: Today, Fuel, Move, Community, Profile",
    "Fuel: barcode, photo recognition, macros, water, saved meals",
    "Move: 1000+ exercises, GIFs, filters, detail timers",
    "Body Report: health score, risks, PDF export, history filters",
    "AI Coach: chat, history, clear chat, voice settings",
    "Community: feed, DMs, creators, live workouts, marketplace",
    "Gym Finder: in-app map, route preview, drawer listings",
    "Supabase, Sentry, compliance, account deletion, 11 languages"
  ], 1.02, 2.12, 5.35, 2.9, { fontSize: 8.6, space: 3.8 });
  card(slide, 7.35, 1.38, 4.95, 4.95);
  slide.addText("Next validation milestones", { x: 7.68, y: 1.72, w: 3.2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  const milestones = [["Q3 2026", "Beta users + retention data"], ["Q4 2026", "Creator pilot + premium testing"], ["Q1 2027", "App Store / Google Play launch"], ["Q2 2027", "Creator-led acquisition + B2B pilots"]];
  milestones.forEach((m, i) => {
    const y = 2.18 + i * 0.75;
    pill(slide, m[0], 7.68, y, 1.1, i % 2 ? C.teal : C.purple);
    slide.addText(m[1], { x: 9.0, y: y + 0.1, w: 2.65, h: 0.12, fontSize: 8.7, color: C.slate, fit: "shrink" });
  });
}

// 14
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 14, "Creator-Led Growth That Scales", "Go-to-market");
  const phases = [["Pre-launch", "Beta users, creator partnerships, referral system"], ["Launch", "App stores, TikTok/Instagram content, ASO"], ["Growth", "Creator pilots, live classes, marketplace offers"], ["Scale", "Universities, gyms, corporate wellness pilots"], ["Global", "Regional creators + multilingual rollout"]];
  phases.forEach((p, i) => {
    const x = 0.82 + i * 2.42;
    card(slide, x, 1.55, 2.08, 1.5, { fill: i === 0 ? C.lavender : C.white });
    slide.addText(p[0], { x: x + 0.16, y: 1.85, w: 1.7, h: 0.16, fontSize: 11, bold: true, color: i % 2 ? C.teal : C.purple, align: "center" });
    slide.addText(p[1], { x: x + 0.18, y: 2.28, w: 1.72, h: 0.28, fontSize: 7.3, color: C.slate, align: "center", fit: "shrink" });
  });
  card(slide, 0.82, 3.7, 5.55, 2.22);
  slide.addText("Acquisition loops", { x: 1.12, y: 4.02, w: 2, h: 0.18, fontSize: 14.5, bold: true, color: C.navy });
  bulletList(slide, ["Creator content drives trust", "Referral rewards drive sharing", "Live workouts drive urgency", "DMs and communities increase retention"], 1.13, 4.43, 4.35, 0.9, { fontSize: 8.6, space: 4 });
  card(slide, 6.82, 3.7, 5.55, 2.22, { fill: "FFF8EA", line: "FFE2A3" });
  slide.addText("Partnership targets", { x: 7.12, y: 4.02, w: 2.2, h: 0.18, fontSize: 14.5, bold: true, color: C.navy });
  bulletList(slide, ["Gyms and fitness centers", "Wellness creators and trainers", "Universities and student health programs", "Employer wellness benefit pilots"], 7.13, 4.43, 4.35, 0.9, { fontSize: 8.6, space: 4 });
}

// 15
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 15, "Built for Scale, Trust, and Security", "Technology stack");
  table(slide, [
    [{ text: "Layer", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Technology / Capability", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["Mobile", "React Native + Expo Dev Client"],
    ["Backend", "Supabase Auth, Database, Storage, Realtime"],
    ["AI", "OpenAI-ready architecture + rule-based fallback"],
    ["Health data", "HealthKit + Health Connect"],
    ["Maps", "In-app map + location route preview"],
    ["Observability", "Sentry crash reporting"],
    ["Localization", "i18next, 11 language files"],
    ["Compliance", "Privacy, terms, account deletion, secure storage"]
  ], 0.82, 1.5, 5.75, 4.2, { fontSize: 8.2 });
  card(slide, 7.15, 1.5, 5.12, 4.2);
  slide.addText("Trust architecture", { x: 7.48, y: 1.84, w: 2.2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  [["Private health data", C.teal], ["Creator verification", C.purple], ["Account deletion", C.coral], ["Crash visibility", C.sky], ["API-key protection", C.amber]].forEach((r, i) => {
    const y = 2.33 + i * 0.52;
    slide.addShape(pptx.ShapeType.roundRect, { x: 7.48, y, w: 3.9, h: 0.34, rectRadius: 0.05, line: { color: r[1], transparency: 70 }, fill: { color: r[1], transparency: 90 } });
    slide.addText(r[0], { x: 7.7, y: y + 0.1, w: 3.2, h: 0.1, fontSize: 8.2, bold: true, color: C.navy, margin: 0 });
  });
  slide.addText("Principle: keep sensitive keys and user data secure while preserving a fast, premium mobile UX.", { x: 7.48, y: 5.14, w: 3.85, h: 0.24, fontSize: 9, color: C.slate, fit: "shrink" });
}

// 16
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 16, "Funding Ask: $150K - $250K", "The ask");
  card(slide, 0.82, 1.44, 5.2, 4.72);
  slide.addText("Use of funds", { x: 1.12, y: 1.78, w: 1.8, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  const funds = [["Marketing + creators", 0.30, C.purple], ["AI personalization", 0.20, C.teal], ["Testing + launch", 0.20, C.sky], ["Marketplace", 0.15, C.amber], ["Legal + ops", 0.15, C.coral]];
  funds.forEach((f, i) => {
    const y = 2.22 + i * 0.53;
    slide.addText(f[0], { x: 1.14, y, w: 1.8, h: 0.12, fontSize: 8.2, bold: true, color: C.navy });
    progressBar(slide, 3.08, y + 0.02, 1.85, f[1], f[2]);
    slide.addText(`${Math.round(f[1] * 100)}%`, { x: 5.05, y, w: 0.42, h: 0.12, fontSize: 8, bold: true, color: C.slate });
  });
  card(slide, 6.68, 1.44, 5.62, 4.72);
  slide.addText("What this unlocks", { x: 7.02, y: 1.78, w: 2.2, h: 0.2, fontSize: 15, bold: true, color: C.navy });
  bulletList(slide, ["Beta cohort and retention metrics", "Creator pilot program", "Premium pricing tests", "App Store / Play Store launch", "Early acquisition and partnership campaigns", "Compliance and infrastructure hardening"], 7.04, 2.22, 4.38, 1.9, { fontSize: 9.2, space: 5 });
  slide.addText("Strategic partners sought: gyms, creators, universities, corporate wellness, and healthcare-adjacent organizations.", { x: 7.04, y: 4.85, w: 4.28, h: 0.32, fontSize: 10.2, bold: true, color: C.purple, fit: "shrink" });
}

// 17
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 17, "Team & Partnership Opportunity", "Team");
  card(slide, 0.82, 1.45, 4.0, 4.75);
  slide.addShape(pptx.ShapeType.ellipse, { x: 2.0, y: 2.0, w: 1.6, h: 1.6, line: { color: C.border }, fill: { color: C.soft } });
  slide.addText("[Founder Name]", { x: 1.2, y: 3.95, w: 3.25, h: 0.22, fontSize: 16, bold: true, color: C.navy, align: "center" });
  slide.addText("Founder / CEO", { x: 1.2, y: 4.34, w: 3.25, h: 0.14, fontSize: 9.2, color: C.slate, align: "center" });
  slide.addText("Add your founder background, health/fitness motivation, technical experience, and why this mission matters.", { x: 1.28, y: 4.84, w: 3.05, h: 0.34, fontSize: 8.6, color: C.slate, align: "center", fit: "shrink" });
  card(slide, 5.35, 1.45, 6.95, 4.75);
  slide.addText("What we need around the founder", { x: 5.72, y: 1.82, w: 3.4, h: 0.22, fontSize: 16, bold: true, color: C.navy });
  bulletList(slide, ["Clinical / preventive-health advisor", "Creator partnerships and community growth lead", "Mobile growth marketing support", "Investor and ecosystem partners in Singapore and global wellness markets", "Design, product, and AI infrastructure advisors"], 5.78, 2.32, 5.5, 1.45, { fontSize: 9.4, space: 5 });
  slide.addText("Message: the product foundation is built; the next phase is validation, distribution, and team expansion.", { x: 5.78, y: 4.68, w: 5.5, h: 0.32, fontSize: 11, bold: true, color: C.purple, fit: "shrink" });
}

// 18
{
  const slide = pptx.addSlide();
  addBg(slide, true);
  addHeader(slide, "The Most Investable Version of Peefit", "Investor hook", true);
  addFooter(slide, 18, true);
  slide.addText("\"Duolingo-style habit formation, MyFitnessPal-style food tracking, Apple Fitness-style workout guidance, Strava-style community, and ChatGPT-style coaching combined into one mobile health intelligence platform.\"", {
    x: 1.08, y: 1.72, w: 10.95, h: 1.36,
    fontSize: 24, bold: true, color: C.white, fit: "shrink", align: "center", valign: "mid"
  });
  card(slide, 1.7, 3.82, 9.9, 1.22, { fill: "FFFFFF", fillT: 90, line: "FFFFFF", lineT: 62 });
  slide.addText("Peefit turns personal health data into sustainable daily behavior change.", { x: 2.06, y: 4.25, w: 9.15, h: 0.2, fontSize: 16, bold: true, color: C.white, align: "center" });
  slide.addText("[Your Name]  |  [Email]  |  [Website]  |  SLINGSHOT 2026", { x: 2.4, y: 6.25, w: 8.5, h: 0.18, fontSize: 11, color: "B9C9DA", align: "center" });
}

// 19
{
  const slide = pptx.addSlide();
  addSlideTitle(slide, 19, "Reference Sources & Editable Assumptions", "Appendix");
  table(slide, [
    [{ text: "Claim used in deck", options: { bold: true, color: C.white, fill: { color: C.navy } } }, { text: "Source / note", options: { bold: true, color: C.white, fill: { color: C.navy } } }],
    ["Wellness economy reached $6.8T in 2024; forecast $9.8T by 2029", "Global Wellness Institute, Global Wellness Economy Monitor 2025"],
    ["Fitness app market: $22.36B in 2026; $56.9B by 2030", "Research and Markets Fitness App Market Report 2026"],
    ["Digital health coaching: $10.99B in 2024; $22.06B by 2030", "Grand View Research digital health coaching report"],
    ["Retention and app-abandonment statistics", "User-provided reference notes; verify before final submission"],
    ["Revenue model, product traction, launch roadmap", "Peefit internal assumptions; edit with actual beta metrics when available"],
    ["Founder/team/contact", "Placeholders for founder to complete"]
  ], 0.76, 1.45, 11.85, 4.25, { fontSize: 8.2 });
  slide.addText("Before a live investor submission, replace placeholders and update beta metrics with real numbers from TestFlight / Google Play Internal testing.", {
    x: 0.88, y: 6.15, w: 11.45, h: 0.25, fontSize: 11, bold: true, color: C.purple, align: "center"
  });
}

fs.mkdirSync(OUT_DIR, { recursive: true });
pptx.writeFile({ fileName: OUT_FILE });
