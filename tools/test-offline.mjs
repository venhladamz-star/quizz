/**
 * Mất mạng giữa trận — đường đi chưa từng được kiểm tra.
 *
 *   node tools/test-offline.mjs
 *
 * Kịch bản:
 *   A. Đang làm câu, mất mạng, bấm trả lời -> phải hiện "Mất kết nối", điểm không đổi
 *      và KHÔNG bị kẹt. Có mạng lại -> câu trả lời được gửi tiếp, sang câu mới.
 *   B. Mất mạng lúc xin câu tiếp -> hiện "Mất kết nối", có mạng lại thì tự chạy tiếp.
 *   C. Trang /host và /board ở khổ 320×568 -> không tràn ngang.
 */
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "..", "shots");
const BANK = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(BANK.map((q) => [q.stem, q]));

let pass = 0;
let fail = 0;
const check = (n, c, d = "") => {
  if (c) { pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else {
    fail += 1;
    console.log(`  ✗ ${n} ${d}`);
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

async function startPlayer(name) {
  await api("host.reset", { key: KEY });
  const j = await api("join", { name });
  await api("host.start", { key: KEY });
  return j.token;
}

const browser = await chromium.launch();

/* ------------------------------- A. mất mạng lúc bấm trả lời */
console.log("\nA. Mất mạng đúng lúc trả lời");
const tokenA = await startPlayer("Offline A");
const ctxA = await browser.newContext({ viewport: { width: 900, height: 900 } });
await ctxA.addInitScript(({ t }) => {
  localStorage.setItem("dtn.token", t);
  localStorage.setItem("dtn.device", "laptop");
}, { t: tokenA });
const pa = await ctxA.newPage();
const errA = [];
pa.on("pageerror", (e) => errA.push(String(e).slice(0, 120)));
await pa.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await pa.waitForSelector(".ans:not([disabled])", { timeout: 30000 });

const scoreBefore = Number(await pa.locator("#score").innerText());
const stem = (await pa.locator("#qstem").innerText()).trim();
const q = byStem.get(stem);
check("đọc được câu hỏi trước khi mất mạng", !!q, stem.slice(0, 40));

await ctxA.setOffline(true);
await pa.locator(".ans").nth(q.correct).click();
await pa.waitForTimeout(1500);

check("hiện thông báo Mất kết nối", await pa.locator("#overlay").isVisible());
const overlayText = (await pa.locator("#overlayBox").innerText()).replace(/\s+/g, " ");
check("thông báo nói đang gửi lại", /Mất kết nối/i.test(overlayText) && /gửi lại/i.test(overlayText),
  overlayText.slice(0, 80));
check("điểm chưa thay đổi khi đang mất mạng",
  Number(await pa.locator("#score").innerText()) === scoreBefore, String(scoreBefore));
await pa.screenshot({ path: path.join(SHOTS, "24-offline.png") });

// có mạng lại
await ctxA.setOffline(false);
await pa.waitForTimeout(9000);
const scoreAfter = Number(await pa.locator("#score").innerText());
check("có mạng lại -> câu trả lời được gửi tiếp (điểm tăng)", scoreAfter > scoreBefore,
  `${scoreBefore} -> ${scoreAfter}`);
check("hết thông báo mất mạng", !(await pa.locator("#overlay").isVisible()));
const answeredNow = await pa.locator(".ans:not([disabled])").count();
check("sang câu mới (nút bấm lại được)", answeredNow === 4, `${answeredNow} nút`);
check("không lỗi JS", errA.length === 0, errA.join(" | "));
await ctxA.close();

/* --------------------------------- B. mất mạng lúc xin câu */
console.log("\nB. Mất mạng lúc xin câu tiếp");
const tokenB = await startPlayer("Offline B");
const ctxB = await browser.newContext({ viewport: { width: 900, height: 900 } });
await ctxB.addInitScript(({ t }) => {
  localStorage.setItem("dtn.token", t);
  localStorage.setItem("dtn.device", "laptop");
}, { t: tokenB });
const pb = await ctxB.newPage();
await pb.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await pb.waitForSelector(".ans:not([disabled])", { timeout: 30000 });

const st = (await pb.locator("#qstem").innerText()).trim();
const qq = byStem.get(st);
await ctxB.setOffline(true);
await pb.locator(".ans").nth(qq.correct).click();
await pb.waitForTimeout(1200);
// đang offline: hệ thống hiện thông báo
check("mất mạng khi chuyển câu -> có thông báo", await pb.locator("#overlay").isVisible());
await ctxB.setOffline(false);
await pb.waitForTimeout(9000);
check("có mạng lại -> tự chạy tiếp, có câu mới",
  (await pb.locator(".ans:not([disabled])").count()) === 4 &&
  Number(await pb.locator("#score").innerText()) >= 1,
  `điểm ${await pb.locator("#score").innerText()}`);
await ctxB.close();

/* ---------------------------- C. /host và /board trên điện thoại nhỏ */
console.log("\nC. /host và /board ở 320×568");
const ctxC = await browser.newContext({ ...devices["iPhone SE"] });
const hostPage = await ctxC.newPage();
await hostPage.goto(`${BASE}/host`, { waitUntil: "domcontentloaded" });
await hostPage.waitForTimeout(600);
const hostOver = await hostPage.evaluate(() =>
  document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("/host không tràn ngang ở 320px", hostOver <= 1, `tràn ${hostOver}px`);
check("/host vẫn nhập được mã", await hostPage.locator("#key").isVisible());
await hostPage.screenshot({ path: path.join(SHOTS, "25-host-320.png") });

const boardPage = await ctxC.newPage();
await boardPage.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await boardPage.waitForTimeout(1200);
const boardOver = await boardPage.evaluate(() =>
  document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("/board không tràn ngang ở 320px", boardOver <= 1, `tràn ${boardOver}px`);
const nameW = await boardPage.evaluate(() => {
  const td = document.querySelector("td.name");
  return td ? Math.round(td.getBoundingClientRect().width) : 0;
});
check("/board cột tên còn đủ rộng", nameW > 60, `${nameW}px`);
await boardPage.screenshot({ path: path.join(SHOTS, "26-board-320.png") });
await ctxC.close();

await api("host.reset", { key: KEY });
await browser.close();
console.log(`\n${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
