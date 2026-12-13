/**
 * Soát tài nguyên: mở từng trang, ghi lại MỌI request lỗi (>=400) và lỗi console.
 * Đây là cách bắt ảnh/font/script bị thiếu mà test chức năng không thấy.
 *
 *   node tools/test-links.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const out = {};
const browser = await chromium.launch();

async function visit(label, url, { token, name, wait = 2500 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  if (token) {
    await ctx.addInitScript(({ t, n }) => {
      localStorage.setItem("dtn.token", t);
      localStorage.setItem("dtn.name", n);
    }, { t: token, n: name });
  }
  const page = await ctx.newPage();
  const bad = [];
  const errs = [];
  const consoleErr = [];

  page.on("response", (r) => {
    if (r.status() >= 400) bad.push(`${r.status()} ${r.url().replace(BASE, "")}`);
  });
  page.on("requestfailed", (r) => bad.push(`FAIL ${r.url().replace(BASE, "")} ${r.failure()?.errorText || ""}`));
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 180)));
  page.on("console", (m) => { if (m.type() === "error") consoleErr.push(m.text().slice(0, 180)); });

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(wait);

  // đo font có thật sự nạp không
  const fontOk = await page.evaluate(() => document.fonts.check('16px "Be Vietnam Pro"'));

  out[label] = { bad, errs, consoleErr, fontOk, url: page.url().replace(BASE, "") };
  await ctx.close();
}

// chuẩn bị: 1 người chơi đang trong ván
await api("host.reset", { key: KEY });
const p = await api("join", { name: "Link Check" });
await api("host.start", { key: KEY });

await visit("join", `${BASE}/`, {});
await visit("play", `${BASE}/play.html`, { token: p.token, name: "Link Check" });
await visit("board", `${BASE}/board`, {});
await visit("host", `${BASE}/host`, {});

// đáp án không được tải được
const probe = await fetch(`${BASE}/data/questions.json`);
out.questionsFileHidden = probe.status;

await api("host.reset", { key: KEY });
await browser.close();

const totalBad = Object.values(out).reduce((n, v) => n + (v && v.bad ? v.bad.length : 0), 0);
const totalErr = Object.values(out).reduce((n, v) => n + (v && v.errs ? v.errs.length : 0), 0);
console.log(JSON.stringify(out, null, 1));
console.log(`\nTổng request lỗi: ${totalBad} | Tổng lỗi JS: ${totalErr}`);
if (totalBad || totalErr) process.exitCode = 1;
