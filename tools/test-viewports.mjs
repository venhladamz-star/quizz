/**
 * Soát theo ma trận kích thước màn hình thật + toàn vẹn chữ tiếng Việt.
 *
 *   node tools/test-viewports.mjs
 *
 * Với mỗi khổ máy: mở /play (đã có phiên), kiểm tra
 *   - không tràn ngang
 *   - cả 4 đáp án nằm trong màn hình (không phải cuộn mới thấy)
 *   - canvas đúng kích thước theo thiết bị đã chọn
 */
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "..", "shots");

// Câu dài nhất trong ngân hàng — dùng làm ca xấu nhất khi đo bố cục
const BANK = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const LONGEST_STEM = BANK.reduce((a, b) => (b.stem.length > a.stem.length ? b : a)).stem;

let pass = 0;
let fail = 0;
const check = (n, c, d = "") => {
  if (c) { pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else {
    fail += 1;
    console.log(`  ✗ ${n} ${d}`);
    // Dòng ASCII để máy đọc được dù console làm hỏng dấu tiếng Việt
    console.log(`FAILCHECK|${d || n}`);
  }
};

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const VIEWPORTS = [
  { name: "iPhone SE", w: 320, h: 568, dev: "phone" },
  { name: "Android nhỏ", w: 360, h: 640, dev: "phone" },
  { name: "Pixel 7", w: 412, h: 915, dev: "phone" },
  { name: "iPhone 15 Pro Max", w: 430, h: 932, dev: "phone" },
  { name: "Điện thoại nằm ngang", w: 844, h: 390, dev: "phone" },
  { name: "iPad dọc", w: 768, h: 1024, dev: "phone" },
  { name: "Laptop nhỏ 1366×768", w: 1366, h: 768, dev: "laptop" },
  { name: "Laptop 1440×900", w: 1440, h: 900, dev: "laptop" },
  { name: "Máy chiếu 1024×768", w: 1024, h: 768, dev: "laptop" },
  { name: "Màn hình lớn 1920×1080", w: 1920, h: 1080, dev: "laptop" },
];

const browser = await chromium.launch();
await api("host.reset", { key: KEY });

for (const vp of VIEWPORTS) {
  console.log(`\n${vp.name} — ${vp.w}×${vp.h} (${vp.dev})`);
  await api("host.reset", { key: KEY });
  const j = await api("join", { name: `VP ${Math.round(Math.random() * 9999)}` });
  await api("host.start", { key: KEY });

  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  await ctx.addInitScript(({ t, n, d }) => {
    localStorage.setItem("dtn.token", t);
    localStorage.setItem("dtn.name", n);
    localStorage.setItem("dtn.device", d);
  }, { t: j.token, n: "VP", d: vp.dev });

  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  await page.goto(`${BASE}/play.html`, { waitUntil: "networkidle" });
  await page.waitForSelector(".ans", { timeout: 20000 });
  // 4 nút phải có kích thước thật rồi mới đo (tránh đo lúc còn 0px)
  await page.waitForFunction(() => {
    const b = [...document.querySelectorAll(".ans")];
    return b.length === 4 && b.every((x) => x.getBoundingClientRect().height > 20);
  }, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  const measure = () => page.evaluate(() => {
    const doc = document.documentElement;
    const c = document.querySelector("#shell canvas");
    const answers = [...document.querySelectorAll(".ans")].map((b) => b.getBoundingClientRect());
    const vh = window.innerHeight;
    return {
      overflowX: doc.scrollWidth - document.documentElement.clientWidth,
      canvas: c ? { w: c.width, h: c.height } : null,
      answersBelowFold: answers.filter((r) => r.bottom > vh + 1).length,
      answerCount: answers.length,
      minTap: answers.length ? Math.min(...answers.map((r) => r.height)) : 0,
      overflowPx: answers.length ? Math.round(Math.max(...answers.map((r) => r.bottom)) - vh) : 0,
      stemLen: (document.getElementById("qstem")?.textContent || "").length,
      cardH: Math.round(document.getElementById("qcard")?.getBoundingClientRect().height || 0),
      arenaH: Math.round(document.getElementById("shell")?.getBoundingClientRect().height || 0),
    };
  });

  // Đo tới khi bố cục ổn định (tối đa 10 s) — dưới tải nặng máy chậm render hơn,
  // đo một lần sẽ ra kết quả sai.
  let m = await measure();
  const deadline = Date.now() + 10000;
  while (m.answersBelowFold > 0 && Date.now() < deadline) {
    await page.waitForTimeout(300);
    m = await measure();
  }

  check("không tràn ngang", m.overflowX <= 1, `tràn ${m.overflowX}px`);
  check("có đủ 4 đáp án", m.answerCount === 4, String(m.answerCount));
  check("cả 4 đáp án nằm trong màn hình", m.answersBelowFold === 0,
    `${m.answersBelowFold} nút dưới màn hình | tràn ${m.overflowPx}px | câu ${m.stemLen} ký tự | card ${m.cardH}px | arena ${m.arenaH}px`);
  check("nút đáp án >= 48px để chạm", m.minTap >= 48, `${m.minTap.toFixed(0)}px`);

  const want = vp.dev === "phone" ? [480, 400] : [960, 340];
  check(`canvas ${want[0]}×${want[1]}`, m.canvas && m.canvas.w === want[0] && m.canvas.h === want[1],
    m.canvas ? `${m.canvas.w}×${m.canvas.h}` : "không có canvas");
  check("không lỗi JS", errs.length === 0, errs.join(" | "));

  // ---- Trường hợp xấu nhất: dùng đúng câu DÀI NHẤT trong ngân hàng (460 ký tự).
  // Phần đề được phép cuộn bên trong, nhưng 4 đáp án phải luôn nằm trong màn hình.
  await page.evaluate((longest) => {
    const el = document.getElementById("qstem");
    if (el) el.textContent = longest;
  }, LONGEST_STEM);
  await page.waitForTimeout(400);
  let worst = await measure();
  const dl = Date.now() + 6000;
  while (worst.answersBelowFold > 0 && Date.now() < dl) {
    await page.waitForTimeout(300);
    worst = await measure();
  }
  check("câu dài nhất (460 ký tự) vẫn đủ 4 đáp án", worst.answersBelowFold === 0,
    `${worst.answersBelowFold} nút dưới màn hình | tràn ${worst.overflowPx}px | card ${worst.cardH}px | arena ${worst.arenaH}px`);
  check("câu dài không tràn ngang", worst.overflowX <= 1, `tràn ${worst.overflowX}px`);

  await page.screenshot({ path: path.join(SHOTS, `vp-${vp.w}x${vp.h}.png`) });
  await ctx.close();
}

/* ------------------------------------- toàn vẹn chữ tiếng Việt trên web */
console.log("\nToàn vẹn chữ tiếng Việt");
const MUST = [
  ["/", "Đấu trường"],
  ["/", "Điện thoại"],
  ["/js/play.js", "Quái 2"],
  ["/board", "Bảng xếp hạng"],
  ["/host", "Điều khiển"],
];
for (const [url, needle] of MUST) {
  const body = await (await fetch(`${BASE}${url}`)).text();
  check(`${url} chứa "${needle}"`, body.includes(needle));
  const broken = ["Ã", "áº", "á»", "Ä‘"].filter((b) => body.includes(b));
  check(`${url} không có chữ hỏng`, broken.length === 0, broken.join(","));
}

await api("host.reset", { key: KEY });
await browser.close();
console.log(`\n${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
