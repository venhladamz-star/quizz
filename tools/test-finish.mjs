/**
 * Kiểm tra 2 tình huống dễ sai nhất:
 *   A. Giáo viên kết thúc ván khi sinh viên đang làm bài -> máy sinh viên phải hiện
 *      đúng điểm + hạng (không phải điểm lúc mới vào).
 *   B. Giáo viên Reboot khi sinh viên đang ngồi ở phòng chờ -> máy sinh viên
 *      phải tự quay về trang nhập tên.
 *
 *   node tools/test-finish.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "..", "shots");
fs.mkdirSync(SHOTS, { recursive: true });

const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const out = { errors: [] };
const browser = await chromium.launch();

/* ---------------------------------------------- A. kết thúc khi đang chơi */
await api("host.reset", { key: KEY });
const a = await api("join", { name: "Ket Thuc A" });
await api("host.start", { key: KEY });

// trả lời đúng 3 câu -> 3 điểm, rồi để máy chủ chốt ván
async function answerCorrect(token, n) {
  for (let i = 0; i < n; i += 1) {
    const r = await api("next", { token });
    const q = byStem.get(r.encounter.stem);
    await api("answer", { token, encounterId: r.encounter.id, choice: q.correct });
  }
}
await answerCorrect(a.token, 3);

const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
await ctx.addInitScript(({ token, name }) => {
  localStorage.setItem("dtn.token", token);
  localStorage.setItem("dtn.name", name);
}, { token: a.token, name: "Ket Thuc A" });
const page = await ctx.newPage();
page.on("pageerror", (e) => out.errors.push("A: " + String(e).slice(0, 160)));

await page.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".ans", { timeout: 12000 });
out.scoreWhilePlaying = await page.locator("#score").innerText();

await api("host.end", { key: KEY });
await page.waitForTimeout(4500);          // chờ nhịp watchGame 3 s
out.overlayVisible = await page.locator("#overlay").isVisible();
out.overlayText = (await page.locator("#overlayBox").innerText()).replace(/\s+/g, " ").slice(0, 120);
await page.screenshot({ path: path.join(SHOTS, "15-finish-overlay.png") });
await ctx.close();

/* ------------------------------------------------ B. reboot khi đang chờ */
await api("host.reset", { key: KEY });
const b = await api("join", { name: "Reboot B" });     // ván ở trạng thái lobby

const ctx2 = await browser.newContext({ viewport: { width: 900, height: 800 } });
await ctx2.addInitScript(({ token, name }) => {
  localStorage.setItem("dtn.token", token);
  localStorage.setItem("dtn.name", name);
}, { token: b.token, name: "Reboot B" });
const page2 = await ctx2.newPage();
page2.on("pageerror", (e) => out.errors.push("B: " + String(e).slice(0, 160)));
await page2.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await page2.waitForTimeout(800);
out.waitingShown = (await page2.locator("#overlayBox").innerText()).includes("Chờ giáo viên");

await api("host.reset", { key: KEY });     // giáo viên reboot
await page2.waitForTimeout(3000);
out.redirectedHome = /\/$/.test(new URL(page2.url()).pathname);
out.tokenCleared = await page2.evaluate(() => !localStorage.getItem("dtn.token"));
await ctx2.close();

/* ---------------------------------- C. bấm Bắt đầu khi ván trước đã kết thúc */
await api("host.reset", { key: KEY });
const c = await api("join", { name: "Start C" });
await api("host.start", { key: KEY });
await api("host.end", { key: KEY });
out.startAfterOver = (await api("host.start", { key: KEY })).error || "KHÔNG CHẶN";
// dọn
await api("host.reset", { key: KEY });
void c;

await browser.close();
console.log(JSON.stringify(out, null, 1));
if (out.errors.length) process.exitCode = 1;
