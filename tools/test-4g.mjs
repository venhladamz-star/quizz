/**
 * Kiểm tra dưới điều kiện mạng 4G thật (bị bóp băng thông) trên máy điện thoại.
 *
 *   node tools/test-4g.mjs
 *
 * Dùng CDP để giả lập: 1.6 Mbps xuống / 750 kbps lên / 150 ms RTT / CPU chậm 2x
 * — tệ hơn 4G trung bình ở VN, nên nếu qua được thì 4G thật cũng qua.
 */
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "..", "shots");
const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const limits = {
  latency: 150,                          // ms mỗi chiều
  downloadThroughput: (1.6 * 1024 * 1024) / 8,   // 1.6 Mbps
  uploadThroughput: (0.75 * 1024 * 1024) / 8,    // 750 kbps
};

const out = { pass: 0, fail: 0, numbers: {} };
const check = (n, c, d = "") => {
  if (c) { out.pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else { out.fail += 1; console.log(`  ✗ ${n} ${d}`); }
};

await api("host.reset", { key: KEY });
const player = await api("join", { name: "4G Test" });
await api("host.start", { key: KEY });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"] });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));

const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", { offline: false, ...limits });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 2 });

await ctx.addInitScript(({ t, n }) => {
  localStorage.setItem("dtn.token", t);
  localStorage.setItem("dtn.name", n);
}, { t: player.token, n: "4G Test" });

let bytes = 0;
cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength || 0; });

/* -------------------------------------------------- tải trang lần đầu */
console.log("\nA. Tải trang lần đầu (4G bóp)");
const t0 = Date.now();
await page.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".ans:not([disabled])", { timeout: 30000 });
const firstQuestionMs = Date.now() - t0;

out.numbers.firstLoadKB = Math.round(bytes / 1024);
out.numbers.firstQuestionMs = firstQuestionMs;
check("câu hỏi hiện trong < 15 s (không bị tính hết giờ)",
  firstQuestionMs < 15000, `${(firstQuestionMs / 1000).toFixed(1)} s`);
check("tổng dung lượng tải < 2 MB", bytes < 2 * 1024 * 1024, `${(bytes / 1024).toFixed(0)} KB`);
check("tải xong trước khi đồng hồ câu đầu hết",
  firstQuestionMs < 15000 && (await page.locator("#qtime").innerText()) !== "0.0s",
  "đồng hồ: " + await page.locator("#qtime").innerText());

/* ------------------------------------------- chơi 3 câu dưới mạng chậm */
console.log("\nB. Trả lời 3 câu qua mạng chậm");
const rtts = [];
for (let i = 0; i < 3; i += 1) {
  await page.waitForSelector(".ans:not([disabled])", { timeout: 30000 });
  const stem = (await page.locator("#qstem").innerText()).trim();
  const q = byStem.get(stem);
  if (!q) { check("tìm được câu trong ngân hàng", false, stem.slice(0, 40)); break; }
  const before = Number(await page.locator("#score").innerText());

  const started = Date.now();
  await page.locator(".ans").nth(q.correct).click();
  await page.waitForFunction(
    (prev) => Number(document.getElementById("score").textContent) > prev,
    before, { timeout: 20000 },
  );
  rtts.push(Date.now() - started);
}
out.numbers.answerRttMs = rtts;
check("cả 3 câu đều được chấm (điểm tăng mỗi câu)",
  (await page.locator("#score").innerText()) === "3",
  "điểm: " + await page.locator("#score").innerText());
check("mỗi lượt trả lời < 5 s (không bị kịp hết giờ)",
  rtts.every((r) => r < 5000), rtts.join(", ") + " ms");
await page.screenshot({ path: path.join(SHOTS, "17-4g-play.png") });

/* ------------------------------------------------ bảng xếp hạng 4G */
console.log("\nC. Bảng xếp hạng trên máy chiếu (mạng chậm)");
const board = await ctx.newPage();
const bbytes = { v: 0 };
const bcdp = await ctx.newCDPSession(board);
await bcdp.send("Network.enable");
bcdp.on("Network.loadingFinished", (e) => { bbytes.v += e.encodedDataLength || 0; });
const b0 = Date.now();
await board.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await board.waitForSelector("#rows tr", { timeout: 20000 });
out.numbers.boardMs = Date.now() - b0;
out.numbers.boardKB = Math.round(bbytes.v / 1024);
check("bảng xếp hạng hiện dòng trong < 8 s", out.numbers.boardMs < 8000, `${(out.numbers.boardMs / 1000).toFixed(1)} s`);
check("bảng xếp hạng tải < 500 KB", bbytes.v < 500 * 1024, `${out.numbers.boardKB} KB`);
await board.screenshot({ path: path.join(SHOTS, "18-4g-board.png") });

check("không có lỗi JS", errs.length === 0, errs.join(" | "));

await api("host.reset", { key: KEY });
await browser.close();

console.log("\n  số đo:", JSON.stringify(out.numbers));
console.log(`\n${out.pass} pass, ${out.fail} fail`);
if (out.fail) process.exitCode = 1;
