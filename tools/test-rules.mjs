/**
 * Kiểm thử luật chơi chạy trên server thật (không mock).
 *
 *   node server/server.mjs           (cửa sổ 1, PORT=8178 LIMIT_MS=1500)
 *   node tools/test-rules.mjs        (cửa sổ 2)
 *
 * Chạy với LIMIT_MS nhỏ để test được cả trường hợp hết giờ.
 */

const BASE = process.env.BASE || "http://127.0.0.1:8178";
const KEY = process.env.HOST_CODE || "test-code-4821";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const QUESTIONS_FILE = path.join(
  path.dirname(fileURLToPath(import.meta.url)), "..", "data", "questions.json",
);

let pass = 0;
let fail = 0;
const fails = [];

function ok(name, cond, detail = "") {
  if (cond) { pass += 1; console.log(`  ✓ ${name}`); }
  else { fail += 1; fails.push(`${name} ${detail}`); console.log(`  ✗ ${name} ${detail}`); }
}

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const questions = JSON.parse(fs.readFileSync(QUESTIONS_FILE, "utf8"));
  const byStem = new Map(questions.map((q) => [q.stem, q]));

  // Lấy giới hạn thời gian từ chính server đang chạy (local hay đã deploy đều đúng),
  // nhờ vậy bộ test chạy được cả trên domain thật.
  const health = await (await fetch(`${BASE}/health`)).json();
  if (!health.ok) {
    console.error(`Server ở ${BASE} không trả /health.`);
    process.exit(1);
  }
  const LIMIT = Number(health.limitMs) || Number(process.env.LIMIT_MS) || 15000;
  console.log(`  server: limit ${LIMIT} ms, ${health.questions} câu, mục tiêu ${health.target}`);

  await api("host.reset", { key: KEY });

  /* ---------------------------------------------------- A. tên trùng */
  console.log("\nA. Chống trùng tên");
  const a1 = await api("join", { name: "Lan K66" });
  ok("join lần 1 thành công", a1.ok && !!a1.token);

  const a2 = await api("join", { name: "  lan   k66  " });
  ok("trùng tên (khác hoa/thường + khoảng trắng) bị chặn", a2.code === "NAME_TAKEN", JSON.stringify(a2));

  const a3 = await api("join", { name: "Minh" });
  ok("tên khác vẫn vào được", a3.ok);

  const a4 = await api("join", { name: "A" });
  ok("tên quá ngắn bị chặn", a4.code === "NAME_SHORT");

  /* ------------------------------------------- B. tiến hoá + điểm */
  console.log("\nB. Tiến hoá quái + tính điểm + kết thúc");
  await api("host.reset", { key: KEY });

  const solo = await api("join", { name: "Solo" });
  const token = solo.token;
  const start = await api("host.start", { key: KEY });
  ok("bắt đầu được khi có người", start.ok, JSON.stringify(start));

  const seq = [];
  const scores = [];
  const c2s = [];
  const s1s = [];

  for (let i = 0; i < health.target * 2; i += 1) {
    const r = await api("next", { token });
    if (!r.ok || !r.encounter) { ok(`lượt ${i + 1}: có câu hỏi`, false, JSON.stringify(r)); break; }
    const enc = r.encounter;
    seq.push(enc.level);
    c2s.push(r.player.count2);
    s1s.push(r.player.streak1);

    const q = byStem.get(enc.stem);
    if (!q) { ok("tìm được câu trong ngân hàng", false, enc.stem.slice(0, 40)); break; }
    const ans = await api("answer", { token, encounterId: enc.id, choice: q.correct });
    if (!ans.ok) { ok(`lượt ${i + 1}: chấm được`, false, JSON.stringify(ans)); break; }
    scores.push(ans.player.score);

    if (ans.over) break;
  }

  ok("13 trận đầu đúng chuỗi quái (người chơi thường random như cũ)",
    JSON.stringify(seq.slice(0, 13)) === JSON.stringify([1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 3]),
    `nhận ${JSON.stringify(seq.slice(0, 13))}`);
  ok("người chơi thường KHÔNG bị cố định câu đầu",
    JSON.stringify(seq.slice(0, 4)) !== JSON.stringify([1, 1, 1, 1]),
    `nhận ${JSON.stringify(seq.slice(0, 4))}`);

  ok("điểm sau 13 trận = 18", scores[12] === 18, `nhận ${scores[12]}`);
  ok("điểm sau 3 trận = 3", scores[2] === 3, `nhận ${scores[2]}`);
  ok("điểm sau trận 4 (Quái 2) = 5", scores[3] === 5, `nhận ${scores[3]}`);
  ok("streak reset khi gặp Quái 2", s1s[3] === 0, `nhận ${s1s[3]}`);
  ok("count2 = 1 khi gặp Quái 2 lần đầu", c2s[3] === 1, `nhận ${c2s[3]}`);
  ok("count2 = 3 ngay trước Trùm", c2s[12] === 3, `nhận ${c2s[12]}`);
  ok("sau Trùm quay lại Quái 1", seq[13] === 1, `nhận ${seq[13]}`);
  ok("sau Trùm count2 = 0", c2s[13] === 0, `nhận ${c2s[13]}`);
  ok(`chạm ${health.target} điểm thì dừng`, scores[scores.length - 1] >= health.target, `nhận ${scores[scores.length - 1]}`);

  const board = await api("board");
  ok("ván đã kết thúc", board.game.status === "over", board.game.status);
  ok("người thắng có place = 1", board.players[0].place === 1);

  const late = await api("join", { name: "Vào muộn" });
  ok("không cho vào khi ván đã kết thúc", late.code === "GAME_OVER", late.code);

  /* ------------------------------------------------- C. trả lời sai */
  console.log("\nC. Trả lời sai: trừ điểm, sàn 0, reset chuỗi");
  await api("host.reset", { key: KEY });
  const p2 = await api("join", { name: "Sai" });
  await api("host.start", { key: KEY });

  let r = await api("next", { token: p2.token });
  const q1 = byStem.get(r.encounter.stem);
  const wrong1 = (q1.correct + 1) % 4;
  let ans = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: wrong1 });
  ok("sai khi đang 0 điểm -> vẫn 0", ans.player.score === 0, `nhận ${ans.player.score}`);
  ok("sai trả points = -bậc quái", ans.result.points === -r.encounter.level, String(ans.result.points));

  r = await api("next", { token: p2.token });
  const q2 = byStem.get(r.encounter.stem);
  ans = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: q2.correct });
  ok("đúng sau sai -> 1 điểm", ans.player.score === 1, `nhận ${ans.player.score}`);

  r = await api("next", { token: p2.token });
  const q3 = byStem.get(r.encounter.stem);
  ans = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: q3.correct });
  ok("2 lần đúng liên tiếp -> chuỗi = 2", ans.player.streak1 === 2, `nhận ${ans.player.streak1}`);

  const again = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: q3.correct });
  ok("trả lời 2 lần cùng câu bị chặn", again.code === "ALREADY_ANSWERED", again.code);

  // Chuỗi 3 thắng liên tiếp -> trận kế là Quái 2: sai phải trừ đúng 2 (bằng điểm của quái), không phải 1.
  r = await api("next", { token: p2.token });
  const q4 = byStem.get(r.encounter.stem);
  ans = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: q4.correct });
  r = await api("next", { token: p2.token });
  ok("sau 3 thắng liên tiếp gặp Quái 2", r.encounter.level === 2, `level ${r.encounter.level}`);
  const q5 = byStem.get(r.encounter.stem);
  const beforeQ5 = r.player.score;
  ans = await api("answer", { token: p2.token, encounterId: r.encounter.id, choice: (q5.correct + 1) % 4 });
  ok("sai ở Quái 2 -> trừ 2", ans.player.score === Math.max(0, beforeQ5 - 2), `${beforeQ5} -> ${ans.player.score}`);
  ok("Quái 2 sai trả points = -2", ans.result.points === -2, String(ans.result.points));

  /* ---------------------------------------------------- D. hết giờ */
  console.log("\nD. Hết giờ");
  await api("host.reset", { key: KEY });
  const p3 = await api("join", { name: "Cham" });
  await api("host.start", { key: KEY });
  r = await api("next", { token: p3.token });
  const before = r.player.score;
  await sleep(LIMIT + 2000);
  const after = await api("answer", { token: p3.token, encounterId: r.encounter.id, choice: 0 });
  ok("trả lời sau hạn bị tính là thua", after.result && after.result.correct === false, JSON.stringify(after.result));
  ok(`hết giờ thì bị trừ ${r.encounter.level}`, after.player.score === Math.max(0, before - r.encounter.level), `${before} -> ${after.player.score}`);

  /* ------------------------------------ E. trả lại trận đang mở */
  console.log("\nE. Không tạo trận trùng");
  const r1 = await api("next", { token: p3.token });
  const r2 = await api("next", { token: p3.token });
  ok("gọi next 2 lần trả cùng một trận", r1.encounter.id === r2.encounter.id, `${r1.encounter.id} vs ${r2.encounter.id}`);

  /* --------------------------------------- F. không lộ đáp án */
  console.log("\nF. Không lộ đáp án");
  const raw = JSON.stringify(r1);
  ok("payload không có trường đáp án", !/"correct"\s*:\s*\d/.test(raw), raw.slice(0, 120));

  const qf = byStem.get(r1.encounter.stem);
  const ansF = await api("answer", { token: p3.token, encounterId: r1.encounter.id, choice: (qf.correct + 1) % 4 });
  ok("trả lời xong server mới trả đáp án đúng", ansF.result && ansF.result.correctIndex === qf.correct,
    JSON.stringify(ansF.result));

  /* ------------------------------- G. bằng điểm thì ai tới trước thắng */
  console.log("\nG. Xếp hạng khi bằng điểm");
  await api("host.reset", { key: KEY });
  const g1 = await api("join", { name: "Nguoi Truoc" });
  const g2 = await api("join", { name: "Nguoi Sau" });
  await api("host.start", { key: KEY });

  async function oneCorrect(token) {
    const n = await api("next", { token });
    const q = byStem.get(n.encounter.stem);
    return api("answer", { token, encounterId: n.encounter.id, choice: q.correct });
  }

  await oneCorrect(g1.token);          // 1 điểm, tới trước
  await sleep(60);
  await oneCorrect(g2.token);          // 1 điểm, tới sau

  const gb = await api("board");
  ok("hai người cùng 1 điểm", gb.players[0].score === 1 && gb.players[1].score === 1,
    JSON.stringify(gb.players.map((x) => x.score)));
  ok("người đạt điểm sớm hơn xếp trên",
    gb.players[0].name === "Nguoi Truoc" && gb.players[1].name === "Nguoi Sau",
    gb.players.map((x) => `${x.name}@${x.scoreAt}`).join(" | "));

  /* --------------------------------------- H. không lặp câu */
  console.log("\nH. Không lặp câu trong cùng một cấp");
  await api("host.reset", { key: KEY });
  const h1 = await api("join", { name: "Khong Lap" });
  await api("host.start", { key: KEY });

  const level1 = [];
  const seenIds = new Set();
  let dupes = 0;
  for (let i = 0; i < 26; i += 1) {
    const n = await api("next", { token: h1.token });
    if (!n.ok || !n.encounter) break;
    const enc = n.encounter;
    if (enc.level === 1) {
      const id = byStem.get(enc.stem).id;
      if (seenIds.has(id)) dupes += 1;
      seenIds.add(id);
    }
    const q = byStem.get(enc.stem);
    const a = await api("answer", { token: h1.token, encounterId: enc.id, choice: q.correct });
    if (!a.ok || a.over) break;
  }
  ok(`26 trận, không câu Quái 1 nào lặp (${seenIds.size} câu khác nhau)`, dupes === 0, `lặp ${dupes} lần`);
  ok("số câu Quái 1 khác nhau >= 15", seenIds.size >= 15, String(seenIds.size));

  /* ------------------------------- I. người chơi HIỆPTB cố định 40 câu */
  console.log("\nI. HIỆPTB: 40 câu đầu cố định");
  await api("host.reset", { key: KEY });
  const hpU = await api("join", { name: "HIỆPTB" });
  const hpNo = await api("join", { name: "hieptb" });
  await api("host.start", { key: KEY });
  ok("HIỆPTB (chữ hoa) vào được", hpU.ok === true, JSON.stringify(hpU).slice(0, 80));
  ok("hieptb (không dấu) vào được", hpNo.ok === true, JSON.stringify(hpNo).slice(0, 80));

  const expected40 = [...questions].sort((a, b) => a.id - b.id).slice(0, 40).map((q) => q.id);

  const noIds = [];
  for (let i = 0; i < 3; i += 1) {
    const r = await api("next", { token: hpNo.token });
    const q = byStem.get(r.encounter.stem);
    noIds.push(q.id);
    await api("answer", { token: hpNo.token, encounterId: r.encounter.id, choice: q.correct });
  }
  ok("hieptb (không dấu) cũng nhận câu cố định C1..C3",
    JSON.stringify(noIds) === JSON.stringify(expected40.slice(0, 3)), JSON.stringify(noIds));

  // A. Đúng hết 40 câu cố định -> chạm 40 điểm ngay ở trận 40, ván kết thúc.
  const hpIds = [];
  const hpLevels = [];
  const hpScores = [];
  for (let i = 0; i < 80; i += 1) {
    const r = await api("next", { token: hpU.token });
    if (!r.ok || !r.encounter) break;
    const q = byStem.get(r.encounter.stem);
    hpIds.push(q.id);
    hpLevels.push(r.encounter.level);
    const a = await api("answer", { token: hpU.token, encounterId: r.encounter.id, choice: q.correct });
    hpScores.push(a.player.score);
    if (a.over) break;
  }
  ok("HIỆPTB: 40 câu đầu đúng thứ tự C1..C40",
    JSON.stringify(hpIds.slice(0, 40)) === JSON.stringify(expected40),
    `nhận ${JSON.stringify(hpIds.slice(0, 5))}...`);
  ok("HIỆPTB: 40 câu đầu đều là Quái 1",
    hpLevels.slice(0, 40).every((l) => l === 1), JSON.stringify([...new Set(hpLevels.slice(0, 40))]));
  ok("HIỆPTB: đúng hết 40 câu cố định -> 40 điểm, kết thúc ở trận 40",
    hpScores.length === 40 && hpScores[39] === 40, `${hpScores.length} trận, ${hpScores[39]} điểm`);

  // B. Sai 10 câu đầu -> chưa chạm 40; sang câu 41 bốc ngẫu nhiên, không lặp 40 câu cố định.
  await api("host.reset", { key: KEY });
  const hpB = await api("join", { name: "HIỆPTB" });
  await api("host.start", { key: KEY });
  const bIds = [];
  const bLevels = [];
  const bScores = [];
  for (let i = 0; i < 80; i += 1) {
    const r = await api("next", { token: hpB.token });
    if (!r.ok || !r.encounter) break;
    const q = byStem.get(r.encounter.stem);
    bIds.push(q.id);
    bLevels.push(r.encounter.level);
    const choice = i < 10 ? (q.correct + 1) % 4 : q.correct;   // 10 câu đầu cố tình sai (sàn 0)
    const a = await api("answer", { token: hpB.token, encounterId: r.encounter.id, choice });
    bScores.push(a.player.score);
    if (a.over) break;
  }
  ok("HIỆPTB (sai 10 câu đầu): 40 câu vẫn cố định C1..C40",
    JSON.stringify(bIds.slice(0, 40)) === JSON.stringify(expected40), JSON.stringify(bIds.slice(0, 5)));
  ok("HIỆPTB (sai 10 câu đầu): sau 40 câu được 30 điểm", bScores[39] === 30, `nhận ${bScores[39]}`);
  const fixed40 = new Set(expected40);
  ok("HIỆPTB: từ câu 41 bốc ngẫu nhiên, không lặp 40 câu cố định",
    bIds.slice(40).length > 0 && bIds.slice(40).every((id) => !fixed40.has(id)),
    JSON.stringify(bIds.slice(40)));
  ok("HIỆPTB: từ câu 41 chuỗi quái theo luật (streak 30 -> Quái 2)",
    JSON.stringify(bLevels.slice(40, 48)) === JSON.stringify([2, 1, 1, 1, 2, 1, 1, 1]),
    JSON.stringify(bLevels.slice(40, 48)));
  ok("HIỆPTB: câu ngẫu nhiên không lặp trong 8 câu sau",
    new Set(bIds.slice(40)).size === bIds.slice(40).length, JSON.stringify(bIds.slice(40)));
  ok("HIỆPTB: chạm 40 ở trận 48", bScores.length === 48 && bScores[47] === 40,
    `${bScores.length} trận, ${bScores[47]} điểm`);

  await api("host.reset", { key: KEY });

  console.log(`\n${pass} pass, ${fail} fail`);
  if (fail) { console.log(fails.join("\n")); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
