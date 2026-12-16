/**
 * Soát phiên làm việc và đầu vào bất thường — những chỗ người dùng thật sẽ chạm.
 *
 *   node tools/test-edge.mjs
 */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "shots");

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

const browser = await chromium.launch();
await api("host.reset", { key: KEY });

/* --------------------------------------------------- A. phiên làm việc */
console.log("\nA. Phiên làm việc");

// 1. Mở /play mà chưa có token -> về trang nhập tên
const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
const p1 = await ctx.newPage();
await p1.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await p1.waitForTimeout(800);
check("mở /play không có phiên -> quay về trang chủ", new URL(p1.url()).pathname === "/",
  p1.url());

// 2. Token rác -> xoá phiên, về trang chủ
await p1.evaluate(() => localStorage.setItem("dtn.token", "khong-phai-uuid"));
await p1.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await p1.waitForTimeout(1200);
check("token rác -> quay về trang chủ", new URL(p1.url()).pathname === "/", p1.url());
check("token rác bị xoá khỏi máy", (await p1.evaluate(() => localStorage.getItem("dtn.token"))) === null);
await ctx.close();

// 3. Giáo viên Reboot khi đang chơi -> phiên mất, về trang chủ
const j0 = await api("join", { name: "Edge Reboot" });
await api("host.start", { key: KEY });
const ctx2 = await browser.newContext({ viewport: { width: 900, height: 800 } });
await ctx2.addInitScript(({ t }) => {
  localStorage.setItem("dtn.token", t); localStorage.setItem("dtn.device", "laptop");
}, { t: j0.token });
const p2 = await ctx2.newPage();
await p2.goto(`${BASE}/play.html`, { waitUntil: "networkidle" });
await p2.waitForSelector(".ans", { timeout: 30000 });
await api("host.reset", { key: KEY });
await p2.waitForTimeout(6000);
check("bị Reboot giữa ván -> về trang chủ", new URL(p2.url()).pathname === "/", p2.url());
await ctx2.close();

/* ------------------------------------------------- B. kiểm tra đầu vào */
console.log("\nB. Kiểm tra tên");
await api("host.reset", { key: KEY });
const long25 = await api("join", { name: "a".repeat(25) });
check("tên 25 ký tự -> NAME_LONG", long25.code === "NAME_LONG", String(long25.code));

const exact24 = await api("join", { name: "b".repeat(24) });
check("tên đúng 24 ký tự -> chấp nhận", exact24.ok === true);

const spaced = await api("join", { name: "  Nguyễn   Văn   A  " });
check("khoảng trắng thừa được gộp", spaced.ok === true && spaced.player.name === "Nguyễn Văn A",
  spaced.player?.name);

const emoji = await api("join", { name: "🐱🐶" });
check("tên có emoji -> chấp nhận", emoji.ok === true, JSON.stringify(emoji).slice(0, 60));

const empty = await api("join", { name: "   " });
check("tên toàn khoảng trắng -> NAME_SHORT", empty.code === "NAME_SHORT", empty.code);

/* ------------------------------------------------ C. gọi API sai cách */
console.log("\nC. Gọi API sai cách");
// Phải ở trạng thái đang chạy thì các nhánh lỗi mới đúng là NO_ENCOUNTER
const owner = await api("join", { name: "Chu Phong" });
const thief = await api("join", { name: "Ke Gian" });
await api("host.start", { key: KEY });

const badChoice = await api("answer", { token: owner.token, encounterId: "x", choice: 99 });
check("encounter lạ -> NO_ENCOUNTER", badChoice.code === "NO_ENCOUNTER", String(badChoice.code));

const badToken = await api("next", { token: "rác" });
check("token rác khi xin câu -> NO_SESSION", badToken.code === "NO_SESSION", String(badToken.code));

// người này trả lời vào trận của người khác
const enc = await api("next", { token: owner.token });
const steal = await api("answer", {
  token: thief.token, encounterId: enc.encounter.id, choice: 0,
});
check("trả lời vào trận người khác bị chặn", steal.code === "NO_ENCOUNTER", String(steal.code));

const outOfRange = await api("answer", {
  token: owner.token, encounterId: enc.encounter.id, choice: 99,
});
check("chọn đáp án ngoài 0..3 không làm sập, tính là sai",
  outOfRange.ok === true && outOfRange.result?.correct === false,
  JSON.stringify(outOfRange.result));

/* ------------------------------------------------- D. vào giữa ván */
console.log("\nD. Vào giữa ván");
const late = await api("join", { name: "Vào Muộn" });
const lateNext = await api("next", { token: late.token });
check("người vào giữa ván nhận được câu hỏi",
  late.ok === true && lateNext.ok === true && lateNext.encounter?.opts?.length === 4);

/* --------------------------------- E. bảng xếp hạng 30 người khi kết thúc */
console.log("\nE. Bảng 30 người + màn kết thúc");
await api("host.reset", { key: KEY });
const many = await Promise.all(
  Array.from({ length: 30 }, (_, i) => api("join", { name: `HS ${String(i + 1).padStart(2, "0")}` })),
);
await api("host.start", { key: KEY });
await api("host.end", { key: KEY });

const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const board = await ctx3.newPage();
await board.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await board.waitForTimeout(1500);
const rows = await board.locator("#rows tr").count();
const chips = await board.locator("#rest .chip").count();
check("bảng hiện đủ 30 người (dòng lớn + dải tên)", rows + chips === 30, `${rows} dòng + ${chips} chip`);
check("màn Top 3 hiện ra khi kết thúc", await board.locator("#winners").isVisible());
const podium = (await board.locator("#podium .item").count());
check("Top 3 có đúng 3 dòng", podium === 3, String(podium));
check("không tràn ngang khi 30 người", await board.evaluate(() =>
  document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1));
await board.screenshot({ path: path.join(SHOTS, "23-board-30.png") });
await ctx3.close();

/* ---------------- F. Trả lời đúng lúc giáo viên Reboot ---------------- */
console.log("\nF. Trả lời đúng lúc giáo viên Reboot");
await api("host.reset", { key: KEY });
const racer = await api("join", { name: "Trả Lời Muộn" });
await api("host.start", { key: KEY });
const encR = await api("next", { token: racer.token });
await api("host.reset", { key: KEY });          // giáo viên reboot khi đang làm câu
const lateAns = await api("answer", {
  token: racer.token, encounterId: encR.encounter.id, choice: 0,
});
check("trả lời sau Reboot bị từ chối (không hồi sinh người chơi)",
  lateAns.ok === false, JSON.stringify(lateAns).slice(0, 80));
const bAfter = await api("board");
check("bảng vẫn 0 người sau câu trả lời muộn",
  bAfter.count === 0 && bAfter.game.status === "lobby",
  `${bAfter.count}/${bAfter.game.status}`);

await api("host.reset", { key: KEY });
await browser.close();
console.log(`\n${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
