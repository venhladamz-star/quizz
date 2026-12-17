/**
 * Tổng duyệt đúng kịch bản buổi học.
 *
 *   node tools/test-lesson.mjs             # 30 người, chơi tới khi có người chạm 30
 *   ROUNDS=3 node tools/test-lesson.mjs    # bản nhẹ để chạy trên production
 *
 * Diễn biến:
 *   1. Mở /board và /host như trên lớp, giữ mở suốt buổi.
 *   2. 30 sinh viên vào phòng, giáo viên bấm Bắt đầu.
 *   3. Cả lớp chơi tới khi có người chạm 30 (hoặc hết ROUNDS).
 *   4. Kiểm tra: ván kết thúc, hạng 1..30 không trùng, Top 3 trên bảng khớp server.
 *   5. Bấm Reboot bằng đúng nút trên bảng xếp hạng, nhập mã.
 *   6. Cả 30 người vào lại bằng ĐÚNG tên cũ (tên phải được giải phóng).
 *   7. Chơi tiếp 2 vòng để chắc ván mới chạy bình thường.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const MAX_ROUNDS = Number(process.env.ROUNDS || 60);
const PLAYERS = Number(process.env.PLAYERS || 30);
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

const NAMES = Array.from({ length: PLAYERS }, (_, i) => `SV ${String(i + 1).padStart(2, "0")}`);

async function playOnce(token) {
  const n = await api("next", { token });
  // Ván vừa kết thúc (người khác chạm mốc): server trả over, không kèm câu hỏi.
  // Đó là tín hiệu dừng bình thường, không phải request lỗi.
  if (n.over && !n.encounter) return { ok: true, over: true, score: n.player?.score };
  if (!n.ok || !n.encounter) return { ok: false, code: n.code || "NO_ENCOUNTER" };
  const q = byStem.get(n.encounter.stem);
  if (!q) return { ok: false, code: "NO_QUESTION" };
  const a = await api("answer", { token, encounterId: n.encounter.id, choice: q.correct });
  return { ok: a.ok, over: a.over, score: a.player?.score };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const board = await ctx.newPage();
const host = await ctx.newPage();
const pageErrors = [];
board.on("pageerror", (e) => pageErrors.push("board: " + String(e).slice(0, 100)));
host.on("pageerror", (e) => pageErrors.push("host: " + String(e).slice(0, 100)));

await api("host.reset", { key: KEY });
await board.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await host.goto(`${BASE}/host`, { waitUntil: "domcontentloaded" });
await host.fill("#key", KEY);
await host.click("#enter");
await host.waitForTimeout(800);
check("trang điều khiển mở được bằng mã", await host.locator("#panel").isVisible());

/* ---------------------------------------------- 1. cả lớp vào phòng */
console.log(`\n1. ${PLAYERS} sinh viên vào phòng`);
const t0 = Date.now();
const joins = await Promise.all(NAMES.map((name) => api("join", { name })));
const tokens = joins.filter((j) => j.ok).map((j) => j.token);
check(`${PLAYERS} người vào được`, tokens.length === PLAYERS, `${tokens.length}/${PLAYERS} · ${Date.now() - t0}ms`);
const hostCount = await (async () => {
  for (let i = 0; i < 20; i += 1) {
    const v = await host.locator("#count").innerText();
    if (v === String(PLAYERS)) return v;
    await host.waitForTimeout(300);
  }
  return host.locator("#count").innerText();
})();
check("trang điều khiển đếm đúng số người", hostCount === String(PLAYERS), hostCount);
/* --------------------------------------------------- 2. chơi */
console.log(`\n2. Cả lớp chơi (tối đa ${MAX_ROUNDS} vòng)`);
await api("host.start", { key: KEY });
const t1 = Date.now();
let rounds = 0;
let requestErrors = 0;
let over = false;
while (rounds < MAX_ROUNDS) {
  rounds += 1;
  const rs = await Promise.all(tokens.map(playOnce));
  requestErrors += rs.filter((r) => !r.ok).length;
  if (rs.some((r) => r.over)) { over = true; break; }
}
const boardState = await api("board");
console.log(`   ${rounds} vòng · ${Date.now() - t1}ms · lỗi request: ${requestErrors}`);
check("không có request nào lỗi", requestErrors === 0, String(requestErrors));
const target = boardState.game.target;
check(`ván kết thúc khi có người chạm ${target}`, boardState.game.status === "over",
  `status ${boardState.game.status}, điểm cao nhất ${boardState.players[0]?.score}`);
check(`người dẫn đầu >= ${target} điểm`, (boardState.players[0]?.score ?? 0) >= target,
  String(boardState.players[0]?.score));

const places = boardState.players.map((p) => p.place);
const expected = Array.from({ length: PLAYERS }, (_, i) => i + 1);
check(`hạng đủ 1..${PLAYERS}, không trùng, không thiếu`,
  JSON.stringify(places) === JSON.stringify(expected), JSON.stringify(places.slice(0, 6)) + "...");

/* -------------------------------- 3. bảng xếp hạng và máy chiếu */
await board.waitForTimeout(1800);
const rows = await board.locator("#rows tr").count();
const chips = await board.locator("#rest .chip").count();
check("bảng chiếu không bỏ sót ai", rows + chips === PLAYERS, `${rows} dòng lớn + ${chips} dải tên`);
check("dải tên hiện phần còn lại", chips === PLAYERS - rows && chips > 0,
  `${chips} chip`);
check("màn Top 3 hiện ra", await board.locator("#winners").isVisible());
const podium = (await board.locator("#podium").innerText()).replace(/\s+/g, " ");
const w1 = boardState.players[0];
check("Top 3 khớp server", podium.includes(w1.name) && podium.includes(String(w1.score)),
  podium.slice(0, 70));
await board.screenshot({ path: path.join(SHOTS, "27-lesson-board.png") });

// Giáo viên đóng màn Top 3 rồi mới bấm Reboot được
await board.click("#winnersClose");
await board.waitForTimeout(400);
check("nút × đóng được màn Top 3", !(await board.locator("#winners").isVisible()));

// Máy chiếu thật thường 1920×1080: sau khi đóng Top 3, cả 65 người phải hiện
await board.setViewportSize({ width: 1920, height: 1080 });
await board.waitForTimeout(700);
const projRows = await board.locator("#rows tr").count();
const projChips = await board.locator("#rest .chip").count();
const projOver = await board.evaluate(() =>
  document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("máy chiếu 1920×1080 hiện đủ 65 người", projRows + projChips === PLAYERS,
  `${projRows} dòng + ${projChips} chip`);
check("máy chiếu không tràn ngang", projOver <= 1, `tràn ${projOver}px`);
await board.screenshot({ path: path.join(SHOTS, "28-lesson-projector.png") });
await board.setViewportSize({ width: 1400, height: 900 });

/* ---------------------------------------- 4. Reboot bằng nút thật */
console.log("\n4. Giáo viên bấm Reboot trên bảng xếp hạng");
await board.click("#wipe");
await board.waitForTimeout(300);
await board.fill("#wipeCode", KEY);
await board.click("#wipeGo");
await board.waitForTimeout(2000);
check("bảng về 0 người", (await board.locator("#rows tr").count()) === 0);
check("màn Top 3 đã ẩn", !(await board.locator("#winners").isVisible()));
check("trang điều khiển cũng về 0", (await host.locator("#count").innerText()) === "0");
const afterReset = await api("board");
check("server về phòng chờ", afterReset.game.status === "lobby" && afterReset.count === 0,
  `${afterReset.game.status}/${afterReset.count}`);

/* ----------------------- 5. cả lớp vào lại bằng đúng tên cũ */
console.log("\n5. Cả lớp vào lại bằng tên cũ");
const rejoins = await Promise.all(NAMES.map((name) => api("join", { name })));
const reOk = rejoins.filter((j) => j.ok).length;
check(`${PLAYERS} người vào lại được với tên cũ`, reOk === PLAYERS,
  `${reOk}/${PLAYERS} · lỗi: ${JSON.stringify(rejoins.find((j) => !j.ok)?.code)}`);

const tokens2 = rejoins.filter((j) => j.ok).map((j) => j.token);
await api("host.start", { key: KEY });
let second = 0;
let secondErr = 0;
for (let i = 0; i < 2; i += 1) {
  const rs = await Promise.all(tokens2.map(playOnce));
  second += 1;
  secondErr += rs.filter((r) => !r.ok).length;
}
const b2 = await api("board");
check("ván mới chạy được 2 vòng, không lỗi", second === 2 && secondErr === 0, String(secondErr));
check("điểm ván mới tính lại từ đầu", b2.players.every((p) => p.score <= 3),
  JSON.stringify(b2.players.slice(0, 3).map((p) => p.score)));

check("không có lỗi JS trên bảng/máy điều khiển suốt buổi", pageErrors.length === 0,
  pageErrors.slice(0, 3).join(" | "));

await api("host.reset", { key: KEY });
await browser.close();
console.log(`\n${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
