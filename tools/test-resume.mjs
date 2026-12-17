/**
 * Ba tình huống chỉ trình duyệt mới bộc lộ:
 *   A. F5 giữa ván -> giữ nguyên điểm (BASE, 15 s/câu)
 *   B. Mở 2 tab cùng một người -> cùng một câu, không tạo trận mới
 *   C. Hết giờ -> trình duyệt tự nộp và bị trừ điểm (FAST, 1.5 s/câu)
 *
 *   node tools/test-resume.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const FAST = process.env.FAST || "http://127.0.0.1:8180";
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

const out = { pass: 0, fail: 0 };
const check = (n, c, d = "") => {
  if (c) { out.pass += 1; console.log(`  ✓ ${n}`); }
  else { out.fail += 1; console.log(`  ✗ ${n} ${d}`); }
};

const api = (base) => async (action, payload = {}) => {
  const res = await fetch(`${base}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
};

async function answerCorrect(base, token, n) {
  const call = api(base);
  for (let i = 0; i < n; i += 1) {
    const r = await call("next", { token });
    const q = byStem.get(r.encounter.stem);
    await call("answer", { token, encounterId: r.encounter.id, choice: q.correct });
  }
}

const browser = await chromium.launch();

/* ------------------------------------------------------- A. F5 giữ điểm */
console.log("\nA. F5 giữa ván");
const A = api(BASE);
await A("host.reset", { key: KEY });
const a = await A("join", { name: "F5 Test" });
await A("host.start", { key: KEY });
await answerCorrect(BASE, a.token, 2);

const ctxA = await browser.newContext({ viewport: { width: 900, height: 800 } });
await ctxA.addInitScript(({ t, n }) => {
  localStorage.setItem("dtn.token", t); localStorage.setItem("dtn.name", n);
}, { t: a.token, n: "F5 Test" });
const pa = await ctxA.newPage();
const errA = [];
pa.on("pageerror", (e) => errA.push(String(e).slice(0, 120)));
await pa.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await pa.waitForSelector(".ans", { timeout: 30000 });
check("vào lại thấy điểm cũ (2)", (await pa.locator("#score").innerText()) === "2");
const stemBefore = await pa.locator("#qstem").innerText();
await pa.reload({ waitUntil: "domcontentloaded" });
await pa.waitForSelector(".ans", { timeout: 30000 });
check("F5 xong vẫn 2 điểm", (await pa.locator("#score").innerText()) === "2");
const stemAfter = await pa.locator("#qstem").innerText();
check("F5 không đổi câu đang làm", stemBefore.trim() === stemAfter.trim());
check("không lỗi JS", errA.length === 0, errA.join(" | "));
await ctxA.close();

/* ----------------------------------------------------- B. hai tab */
console.log("\nB. Mở 2 tab cùng người");
const ctxB1 = await browser.newContext();
const ctxB2 = await browser.newContext();
for (const c of [ctxB1, ctxB2]) {
  await c.addInitScript(({ t, n }) => {
    localStorage.setItem("dtn.token", t); localStorage.setItem("dtn.name", n);
  }, { t: a.token, n: "F5 Test" });
}
const tb1 = await ctxB1.newPage();
const tb2 = await ctxB2.newPage();
await tb1.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await tb2.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await tb1.waitForSelector(".ans", { timeout: 30000 });
await tb2.waitForSelector(".ans", { timeout: 30000 });
const s1 = (await tb1.locator("#qstem").innerText()).trim();
const s2 = (await tb2.locator("#qstem").innerText()).trim();
check("2 tab nhận cùng một câu", s1 === s2, `${s1.slice(0, 30)} vs ${s2.slice(0, 30)}`);

const scoreBefore = await tb1.locator("#score").innerText();
const q = byStem.get(s1);
await tb1.locator(".ans").nth(q.correct).click();
await tb1.waitForTimeout(2200);
check("tab 1 trả lời -> điểm tăng 1", Number(await tb1.locator("#score").innerText()) === Number(scoreBefore) + 1);
await tb2.reload({ waitUntil: "domcontentloaded" });
await tb2.waitForTimeout(1200);
check("tab 2 thấy điểm mới", Number(await tb2.locator("#score").innerText()) === Number(scoreBefore) + 1);
await ctxB1.close();
await ctxB2.close();

/* ------------------------------------------------------- C. hết giờ */
console.log("\nC. Hết giờ (server 1.5 s/câu)");
const C = api(FAST);
const fastHealth = await (await fetch(`${FAST}/health`)).json();
await C("host.reset", { key: KEY });
const c = await C("join", { name: "Timeout Test" });
await C("host.start", { key: KEY });

const ctxC = await browser.newContext({ viewport: { width: 900, height: 800 } });
await ctxC.addInitScript(({ t, n }) => {
  localStorage.setItem("dtn.token", t); localStorage.setItem("dtn.name", n);
}, { t: c.token, n: "Timeout Test" });
const pc = await ctxC.newPage();
const errC = [];
pc.on("pageerror", (e) => errC.push(String(e).slice(0, 120)));
await pc.goto(`${FAST}/play.html`, { waitUntil: "domcontentloaded" });
await pc.waitForSelector(".ans", { timeout: 30000 });
const first = (await pc.locator("#qstem").innerText()).trim();

// không bấm gì, chờ quá hạn (dùng đúng giới hạn của server đang kiểm)
await pc.waitForTimeout(Number(fastHealth.limitMs) + 2600);
const second = (await pc.locator("#qstem").innerText()).trim();
check("hết giờ tự chuyển sang câu khác", first !== second, "vẫn ở câu cũ");
const score = Number(await pc.locator("#score").innerText());
check("hết giờ bị trừ điểm (sàn 0)", score === 0, String(score));
check("không lỗi JS", errC.length === 0, errC.join(" | "));
await ctxC.close();

await A("host.reset", { key: KEY });
await C("host.reset", { key: KEY });
await browser.close();

console.log(`\n${out.pass} pass, ${out.fail} fail`);
if (out.fail) process.exitCode = 1;
