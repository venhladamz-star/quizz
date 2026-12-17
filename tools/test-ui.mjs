/**
 * Kiểm tra giao diện bằng trình duyệt thật: vào phòng, chơi, chụp ảnh.
 *   node tools/test-ui.mjs
 * Yêu cầu: server chạy ở BASE (mặc định http://127.0.0.1:8181, giới hạn 15s/câu).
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

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

const out = { errors: [], console: [], pass: 0, fail: 0 };
const check = (name, cond, detail = "") => {
  if (cond) { out.pass += 1; console.log(`  ✓ ${name} ${detail}`); }
  else { out.fail += 1; out.errors.push(`${name} ${detail}`); console.log(`  ✗ ${name} ${detail}`); }
};
const browser = await chromium.launch();

/* ---- 1. Trang vào trận ---- */
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => out.errors.push(String(e).slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") out.console.push(m.text().slice(0, 160)); });

await api("host.reset", { key: KEY });
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
if (await page.locator("#pick").isVisible()) await page.click('.pick-card[data-pick="laptop"]');
await page.waitForTimeout(200);
await shot(page, "01-join");

/* ---- 2. Vào phòng ---- */
await page.fill("#name", "Lan K66");
await page.click("#heroes .hero-pick:nth-child(2)");
await page.click("#go");
await page.waitForURL(/play\.html/, { timeout: 25000 });
await page.waitForTimeout(1200);
await shot(page, "02-waiting");

/* ---- 3. Trùng tên bị chặn ---- */
const ctx2 = await browser.newContext({ viewport: { width: 1000, height: 800 } });
const p2 = await ctx2.newPage();
await p2.goto(BASE, { waitUntil: "domcontentloaded" });
await p2.waitForTimeout(400);
if (await p2.locator("#pick").isVisible()) await p2.click('.pick-card[data-pick="laptop"]');
await p2.waitForTimeout(200);
await p2.fill("#name", "  lan   k66 ");
await p2.click("#go");
await p2.waitForTimeout(800);
const dupText = await p2.locator("#err").innerText();
out.dupText = dupText;
out.dupRejected = /đã có người dùng/i.test(dupText);
await shot(p2, "01b-dup-name");
await ctx2.close();

/* ---- 4. Bắt đầu, chơi 4 câu ---- */
await api("host.start", { key: KEY });
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(".ans", { timeout: 30000 });
await shot(page, "03-question");

const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

const seen = [];
for (let i = 0; i < 4; i += 1) {
  await page.waitForSelector(".ans:not([disabled])", { timeout: 30000 });
  const stem = (await page.locator("#qstem").innerText()).trim();
  const tag = await page.locator("#tag").innerText();
  const q = byStem.get(stem);
  if (!q) { out.errors.push(`không tìm thấy câu: ${stem.slice(0, 60)}`); break; }
  seen.push({ tag, stem: stem.slice(0, 46), correct: q.correct });

  if (i === 0) await shot(page, "04-arena");
  const before = Number(await page.locator("#score").innerText());
  await page.locator(".ans").nth(q.correct).click();

  // Bắt buộc điểm phải tăng: nếu bấm vào nút của câu cũ (mạng chậm làm DOM đổi),
  // test phải FAIL chứ không được lặng lẽ cho qua.
  try {
    await page.waitForFunction(
      (prev) => Number(document.getElementById("score").textContent) > prev,
      before, { timeout: 25000 },
    );
  } catch {
    out.errors.push(`câu ${i + 1}: bấm xong điểm không tăng (trước ${before})`);
  }
  if (i === 0) {
    await page.waitForSelector(".ans.right", { timeout: 5000 });
    const rightIdx = Number(await page.locator(".ans.right").getAttribute("data-index"));
    check("chọn xong tô xanh đáp án đúng", rightIdx === q.correct, `${rightIdx}/${q.correct}`);
    const metaTxt = await page.locator("#qmeta").innerText();
    const m = metaTxt.match(/\+(\d+) nếu đúng · −(\d+) nếu sai/);
    check("câu hỏi ghi rõ +điểm nếu đúng, −điểm nếu sai", !!m && m[1] === m[2], metaTxt);
  }
  await page.waitForTimeout(i === 0 ? 700 : 1400);
  if (i === 0) await shot(page, "05-hit");
  await page.waitForTimeout(1200);
}

out.answered = seen;
out.score = await page.locator("#score").innerText();
check("4 câu đúng liên tiếp -> đúng 5 điểm", out.score === "5", `nhận ${out.score}`);
await shot(page, "06-after");

/* ---- 4c. Chọn sai: vẫn tô xanh đáp án đúng, giữ ~2 s ---- */
await page.waitForSelector(".ans:not([disabled])", { timeout: 30000 });
const stemW = (await page.locator("#qstem").innerText()).trim();
const qw = byStem.get(stemW);
const wrongIdx = (qw.correct + 2) % 4;
await page.locator(".ans").nth(wrongIdx).click();
await page.waitForSelector(".ans.right", { timeout: 5000 });
const rightIdxW = Number(await page.locator(".ans.right").getAttribute("data-index"));
const wrongIdxShown = Number(await page.locator(".ans.wrong").getAttribute("data-index"));
check("chọn sai: tô xanh đáp án đúng", rightIdxW === qw.correct, `${rightIdxW}/${qw.correct}`);
check("chọn sai: đáp án đã chọn bị tô đỏ", wrongIdxShown === wrongIdx, `${wrongIdxShown}/${wrongIdx}`);
await page.waitForTimeout(900);
check("đáp án đúng còn hiện sau 0,9 s (1,5 s mới sang câu)", await page.locator(".ans.right").isVisible());

/* ---- 4b. Thêm vài người chơi để bảng xếp hạng có hạng 2, 3 ---- */
async function bot(name, target) {
  const j = await api("join", { name });
  if (!j.ok) { out.errors.push(`bot ${name}: ${j.error}`); return; }
  for (let i = 0; i < 40; i += 1) {
    const n = await api("next", { token: j.token });
    if (!n.ok || !n.encounter || n.player.score >= target) break;
    const q = byStem.get(n.encounter.stem);
    const a = await api("answer", { token: j.token, encounterId: n.encounter.id, choice: q.correct });
    if (!a.ok || a.over || a.player.score >= target) break;
  }
  return j.token;
}

await bot("Vy - K65", 7);
await bot("Hùng - K66", 3);
await bot("Trang - K65", 1);

/* ---- 5. Bảng xếp hạng ---- */
const board = await ctx.newPage();
await board.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await board.waitForTimeout(1200);
await shot(board, "07-board");
out.boardRows = await board.locator("#rows tr").count();
out.boardText = (await board.locator("#rows").innerText()).replace(/\s+/g, " ").slice(0, 220);

/* ---- 6. Điện thoại ---- */
const phoneCtx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
});
const phone = await phoneCtx.newPage();
phone.on("pageerror", (e) => out.errors.push("phone: " + String(e).slice(0, 160)));
await phone.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await phone.waitForTimeout(1000);
await shot(phone, "08-board-phone");

const phone2Ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
});
const phone2 = await phone2Ctx.newPage();
phone2.on("pageerror", (e) => out.errors.push("phone2: " + String(e).slice(0, 160)));
await phone2.goto(BASE, { waitUntil: "domcontentloaded" });
await phone2.waitForTimeout(400);
if (await phone2.locator("#pick").isVisible()) await phone2.click('.pick-card[data-pick="phone"]');
await phone2.waitForTimeout(200);
await phone2.fill("#name", "Minh - K66");
await phone2.click("#go");
await phone2.waitForURL(/play\.html/, { timeout: 25000 });
await phone2.waitForSelector(".ans", { timeout: 30000 });
await phone2.waitForTimeout(500);
await shot(phone2, "09-play-phone");

/* ---- 7. Kết thúc + Top 3 ---- */
await api("host.end", { key: KEY });
await board.waitForTimeout(1600);
await shot(board, "10-winners");
out.winnersShown = await board.locator("#winners").isVisible();
out.podium = (await board.locator("#podium").innerText()).replace(/\s+/g, " ").slice(0, 220);

await api("host.reset", { key: KEY });
await browser.close();

console.log(JSON.stringify(out, null, 1));
if (out.errors.length) process.exitCode = 1;
