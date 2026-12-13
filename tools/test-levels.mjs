/**
 * Chụp sân đấu ở từng cấp quái (Quái 1 / Quái 2 / Trùm) để kiểm tra hình.
 *   node tools/test-levels.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const KEY = process.env.HOST_CODE || "test-code-4821";
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "shots");
fs.mkdirSync(SHOTS, { recursive: true });

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const questions = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

async function correctAnswers(token, n) {
  for (let i = 0; i < n; i += 1) {
    const r = await api("next", { token });
    if (!r.ok || !r.encounter) return r;
    const q = byStem.get(r.encounter.stem);
    const a = await api("answer", { token, encounterId: r.encounter.id, choice: q.correct });
    if (!a.ok || a.over) return a;
  }
  return null;
}

const browser = await chromium.launch();
const out = {};

async function shoot(label, afterCorrect) {
  await api("host.reset", { key: KEY });
  const j = await api("join", { name: `Bot ${label}` });
  await api("host.start", { key: KEY });
  if (afterCorrect) await correctAnswers(j.token, afterCorrect);
  // gọi next để tạo trận kế tiếp (cấp mong muốn) rồi mở trang
  await api("next", { token: j.token });

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(({ token, name }) => {
    localStorage.setItem("dtn.token", token);
    localStorage.setItem("dtn.name", name);
  }, { token: j.token, name: `Bot ${label}` });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));
  await page.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ans", { timeout: 12000 });
  await page.waitForTimeout(700);
  const tag = await page.locator("#tag").innerText();
  await page.screenshot({ path: path.join(SHOTS, `lv-${label}.png`) });
  out[label] = { tag, errs };
  await ctx.close();
}

await shoot("1", 0);    // Quái 1
await shoot("2", 3);    // sau 3 trận thắng -> Quái 2
await shoot("3", 12);   // sau 3 lần gặp Quái 2 -> Trùm

await api("host.reset", { key: KEY });
await browser.close();
console.log(JSON.stringify(out, null, 1));
